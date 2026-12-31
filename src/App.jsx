import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wrench,
  QrCode,
  ShieldCheck,
  Car,
  Plus,
  Trash2,
  Edit3,
  Printer,
  Copy,
  Check,
  LogOut,
  Lock,
  Eye,
  Calendar,
  Gauge,
  AlertCircle,
  Search,
  X,
  User,
  Download,
  RefreshCw,
  ScanLine,
  MapPin,
  MessageCircle,
  Phone,
  Clock
} from 'lucide-react';

// --- Supabase Configuration (Producción) ---
const SUPABASE_URL = 'https://oonvusxwyjxmegtscvxa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_efo0Y7fqti1JyinwvdSzxA_pzgYOY1W';

const supabaseHeaders = (token = null) => {
  const headers = {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// --- Helpers ---
const generateCode = () => {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let code = 'tm-';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatKm = (num) => {
  const n = Number(num) || 0;
  return n.toLocaleString('es-AR') + ' km';
};

// --- Custom SVG Logo for Taller Málaga (Silueta Deportiva) ---
function TallerLogo({ className = 'w-10 h-10', dark = false }) {
  const strokeColor = dark ? '#000000' : '#f59e0b';
  return (
    <svg
      viewBox="0 0 260 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M6 26C14 31 20 35 28 34C48 31 78 16 112 11C136 7.5 152 11 168 20C180 26.5 189 31 202 32C222 33.5 238 38 254 46"
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 33C16 40 24 44 36 42C68 38 118 39 172 40C202 40.5 224 42 246 49"
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M78 27C94 18 116 14 138 16C150 17 160 22 170 29C144 29 108 30 78 27Z"
        stroke={strokeColor}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse
        cx="244"
        cy="47"
        rx="8"
        ry="3.8"
        transform="rotate(20 244 47)"
        stroke={strokeColor}
        strokeWidth="4"
      />
    </svg>
  );
}

export default function App() {
  const [vehicles, setVehicles] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [authToken, setAuthToken] = useState(() => {
    try {
      return localStorage.getItem('tm_supabase_token') || null;
    } catch {
      return null;
    }
  });
  const [refreshToken, setRefreshToken] = useState(() => {
    try {
      return localStorage.getItem('tm_supabase_refresh_token') || null;
    } catch {
      return null;
    }
  });

  const [mode, setMode] = useState('client');
  const [activeVehicleId, setActiveVehicleId] = useState('');

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    try {
      return Boolean(localStorage.getItem('tm_supabase_token'));
    } catch {
      return false;
    }
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const [showLogForm, setShowLogForm] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [newVehicle, setNewVehicle] = useState({ modelo: '', patente: '', cliente: '' });
  const [editingLogId, setEditingLogId] = useState(null);
  const [logForm, setLogForm] = useState({
    fecha: new Date().toISOString().split('T')[0],
    kilometraje: '',
    servicio: '',
    notas: ''
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Renueva el token de Supabase automáticamente usando el refresh_token
  const renewAuthToken = async () => {
    const rt = refreshToken || (() => {
      try {
        return localStorage.getItem('tm_supabase_refresh_token');
      } catch {
        return null;
      }
    })();
    if (!rt) return null;

    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({ refresh_token: rt })
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.access_token) return null;

      setAuthToken(data.access_token);
      if (data.refresh_token) setRefreshToken(data.refresh_token);
      setIsAdminLoggedIn(true);
      try {
        localStorage.setItem('tm_supabase_token', data.access_token);
        if (data.refresh_token) {
          localStorage.setItem('tm_supabase_refresh_token', data.refresh_token);
        }
      } catch {
        // ignorar errores de localStorage
      }
      return data.access_token;
    } catch {
      return null;
    }
  };

  // Fetch autenticado con auto-renovación si el token expiró (401)
  const fetchWithAuth = async (url, options = {}) => {
    const currentToken = authToken || (() => {
      try {
        return localStorage.getItem('tm_supabase_token');
      } catch {
        return null;
      }
    })();

    const headers = {
      ...supabaseHeaders(currentToken),
      ...(options.headers || {})
    };

    let res = await fetch(url, { ...options, headers });

    if (res.status === 401) {
      const newToken = await renewAuthToken();
      if (newToken) {
        const retryHeaders = {
          ...supabaseHeaders(newToken),
          ...(options.headers || {})
        };
        res = await fetch(url, { ...options, headers: retryHeaders });
      }
    }
    return res;
  };

  const fetchVehiclesFromSupabase = async () => {
    setLoadingData(true);
    try {
      const [vRes, lRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/vehicles?select=*&order=created_at.desc`, {
          headers: supabaseHeaders()
        }),
        fetch(`${SUPABASE_URL}/rest/v1/maintenance_logs?select=*&order=fecha.desc`, {
          headers: supabaseHeaders()
        })
      ]);

      if (!vRes.ok || !lRes.ok) throw new Error('Error al consultar Supabase');
      const vData = await vRes.json();
      const lData = await lRes.json();

      const combined = vData.map((v) => ({
        id: v.id,
        patente: v.patente,
        modelo: v.modelo,
        cliente: v.cliente_nombre || 'Cliente Particular',
        logs: lData
          .filter((l) => l.vehicle_id === v.id)
          .map((l) => ({
            id: l.id,
            fecha: l.fecha,
            kilometraje: l.kilometraje,
            servicio: l.servicio,
            notas: l.notas_publicas || ''
          }))
          .sort((a, b) => {
            if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
            return (Number(b.kilometraje) || 0) - (Number(a.kilometraje) || 0);
          })
      }));

      setVehicles(combined);

      const params = new URLSearchParams(window.location.search);
      let vParam = params.get('v');
      if (!vParam && document.referrer) {
        try {
          const refUrl = new URL(document.referrer);
          vParam = refUrl.searchParams.get('v');
        } catch {
          // ignorar referrer inválido
        }
      }
      if (vParam) {
        const found = combined.find((v) => v.id.toLowerCase() === vParam.toLowerCase());
        if (found) {
          setActiveVehicleId(found.id);
          setMode('client');
          return;
        }
      }
      setActiveVehicleId('');
    } catch {
      showToast('No se pudieron cargar los datos de Supabase.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchVehiclesFromSupabase();
  }, []);

  // --- Escáner de cámara en vivo con jsQR cuando se abre showScanModal ---
  useEffect(() => {
    if (!showScanModal) return;

    let stream = null;
    let animationId = null;
    let active = true;
    setCameraError('');

    const loadJsQR = () =>
      new Promise((resolve, reject) => {
        if (window.jsQR) return resolve(window.jsQR);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
        script.async = true;
        script.onload = () => resolve(window.jsQR);
        script.onerror = () => reject(new Error('No se pudo cargar el lector QR'));
        document.head.appendChild(script);
      });

    const handleDetectedCode = (raw) => {
      if (!raw) return;
      let code = raw.trim();
      try {
        if (code.includes('?v=')) {
          const url = new URL(code.startsWith('http') ? code : `https://${code}`);
          code = url.searchParams.get('v') || code;
        }
      } catch {
        // mantener raw
      }
      const q = code.toLowerCase();
      const found = vehicles.find(
        (v) => v.id.toLowerCase() === q || v.patente.toLowerCase() === q
      );
      if (found) {
        active = false;
        if (stream) stream.getTracks().forEach((t) => t.stop());
        setActiveVehicleId(found.id);
        setShowScanModal(false);
        setScanInput('');
        openNewLogForm();
        showToast(`Vehículo ${found.patente} encontrado`);
      } else {
        setCameraError(`QR leído (${code}), pero no coincide con ningún vehículo.`);
      }
    };

    const startCamera = async () => {
      try {
        const jsQR = await loadJsQR();
        if (!active) return;

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCameraError('Tu navegador no permite abrir la cámara. Buscá por patente abajo.');
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.setAttribute('playsinline', true);
          await video.play();
        }

        const tick = () => {
          if (!active) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
            c.height = v.videoHeight;
            c.width = v.videoWidth;
            const context = c.getContext('2d', { willReadFrequently: true });
            context.drawImage(v, 0, 0, c.width, c.height);
            const imageData = context.getImageData(0, 0, c.width, c.height);
            const qr = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert'
            });
            if (qr && qr.data) {
              handleDetectedCode(qr.data);
              if (!active) return;
            }
          }
          animationId = requestAnimationFrame(tick);
        };
        animationId = requestAnimationFrame(tick);
      } catch {
        if (active) {
          setCameraError('No se pudo acceder a la cámara. Verificá los permisos o buscá por patente.');
        }
      }
    };

    startCamera();

    return () => {
      active = false;
      if (animationId) cancelAnimationFrame(animationId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [showScanModal, vehicles]);

  const activeVehicle = useMemo(() => {
    if (!activeVehicleId) return mode === 'admin' ? vehicles[0] || null : null;
    return vehicles.find((v) => v.id === activeVehicleId) || (mode === 'admin' ? vehicles[0] || null : null);
  }, [vehicles, activeVehicleId, mode]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter(
      (v) =>
        v.patente.toLowerCase().includes(q) ||
        v.modelo.toLowerCase().includes(q) ||
        v.cliente.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q)
    );
  }, [vehicles, searchQuery]);

  const getVehicleUrl = (vehicleId) => {
    return `https://taller-malaga.vercel.app/?v=${encodeURIComponent(vehicleId)}`;
  };

  const getQrImageUrl = (vehicleId, size = 320) => {
    const data = encodeURIComponent(getVehicleUrl(vehicleId));
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${data}`;
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword
        })
      });
      const data = await res.json();
      if (!res.ok || !data.access_token) {
        setLoginError('Correo o contraseña incorrectos.');
        return;
      }
      setAuthToken(data.access_token);
      setRefreshToken(data.refresh_token || null);
      setIsAdminLoggedIn(true);
      try {
        localStorage.setItem('tm_supabase_token', data.access_token);
        if (data.refresh_token) {
          localStorage.setItem('tm_supabase_refresh_token', data.refresh_token);
        }
      } catch {
        // ignore
      }
      setMode('admin');
      showToast('Sesión iniciada como Administrador');
    } catch {
      setLoginError('Error de conexión con Supabase.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setRefreshToken(null);
    setIsAdminLoggedIn(false);
    try {
      localStorage.removeItem('tm_supabase_token');
      localStorage.removeItem('tm_supabase_refresh_token');
    } catch {
      // ignore
    }
    setMode('client');
    showToast('Sesión cerrada');
  };

  const refreshSupabaseSession = async () => {
    const currentRefresh =
      refreshToken || (() => {
        try {
          return localStorage.getItem('tm_supabase_refresh_token');
        } catch {
          return null;
        }
      })();
    if (!currentRefresh) return null;

    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({ refresh_token: currentRefresh })
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.access_token) return null;

      setAuthToken(data.access_token);
      if (data.refresh_token) {
        setRefreshToken(data.refresh_token);
      }
      try {
        localStorage.setItem('tm_supabase_token', data.access_token);
        if (data.refresh_token) {
          localStorage.setItem('tm_supabase_refresh_token', data.refresh_token);
        }
      } catch {
        // ignore
      }
      return data.access_token;
    } catch {
      return null;
    }
  };

  const authenticatedFetch = async (url, options = {}) => {
    const currentToken =
      authToken || (() => {
        try {
          return localStorage.getItem('tm_supabase_token');
        } catch {
          return null;
        }
      })();

    const buildOptions = (token) => ({
      ...options,
      headers: {
        ...supabaseHeaders(token),
        ...(options.headers || {})
      }
    });

    let res = await fetch(url, buildOptions(currentToken));
    if (res.status === 401) {
      const newToken = await refreshSupabaseSession();
      if (newToken) {
        res = await fetch(url, buildOptions(newToken));
      } else {
        handleLogout();
        setMode('admin-login');
        showToast('Tu sesión venció. Volvé a iniciar sesión.');
      }
    }
    return res;
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    if (!newVehicle.modelo.trim() || !newVehicle.patente.trim()) return;

    const newId = generateCode();
    const payload = {
      id: newId,
      modelo: newVehicle.modelo.trim(),
      patente: newVehicle.patente.trim().toUpperCase(),
      cliente_nombre: newVehicle.cliente.trim() || 'Cliente Particular'
    };

    try {
      const res = await authenticatedFetch(`${SUPABASE_URL}/rest/v1/vehicles`, {
        method: 'POST',
        headers: {
          Prefer: 'return=representation'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        if (res.status === 401) {
          showToast('Tu sesión venció. Volvé a iniciar sesión en Panel Admin.');
          handleLogout();
          setMode('admin-login');
          return;
        }
        const errText = await res.text();
        showToast(`Error de Supabase (${res.status}): ${errText}`);
        return;
      }

      const vehicleObj = {
        id: payload.id,
        modelo: payload.modelo,
        patente: payload.patente,
        cliente: payload.cliente_nombre,
        logs: []
      };

      setVehicles((prev) => [vehicleObj, ...prev]);
      setActiveVehicleId(newId);
      setNewVehicle({ modelo: '', patente: '', cliente: '' });
      setShowAddVehicleModal(false);
      showToast(`Vehículo ${vehicleObj.patente} creado en la nube`);
    } catch (err) {
      showToast(`Error de conexión: ${err?.message || err}`);
    }
  };

  const openNewLogForm = () => {
    setEditingLogId(null);
    let savedKm = '';
    if (activeVehicle) {
      try {
        const raw = localStorage.getItem(`tm_last_km_${activeVehicle.id}`);
        if (raw) {
          const { km, ts } = JSON.parse(raw);
          const sixHoursMs = 6 * 60 * 60 * 1000;
          if (Date.now() - ts < sixHoursMs && km) {
            savedKm = String(km);
          } else {
            localStorage.removeItem(`tm_last_km_${activeVehicle.id}`);
          }
        }
      } catch {
        // ignorar errores de localStorage
      }
    }
    setLogForm({
      fecha: new Date().toISOString().split('T')[0],
      kilometraje: savedKm,
      servicio: '',
      notas: ''
    });
    setShowLogForm(true);
  };

  const openEditLogForm = (log) => {
    setEditingLogId(log.id);
    setLogForm({
      fecha: log.fecha,
      kilometraje: String(log.kilometraje || ''),
      servicio: log.servicio,
      notas: log.notas || ''
    });
    setShowLogForm(true);
  };

  const handleSaveLog = async (e) => {
    e.preventDefault();
    if (!activeVehicle || !logForm.servicio.trim() || !logForm.fecha) return;

    const kmNum = parseInt(logForm.kilometraje, 10) || 0;

    try {
      if (editingLogId) {
        const res = await authenticatedFetch(
          `${SUPABASE_URL}/rest/v1/maintenance_logs?id=eq.${editingLogId}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              fecha: logForm.fecha,
              kilometraje: kmNum,
              servicio: logForm.servicio.trim(),
              notas_publicas: logForm.notas.trim()
            })
          }
        );
        if (!res.ok) {
          if (res.status === 401) {
            showToast('Tu sesión venció. Volvé a iniciar sesión en Panel Admin.');
            handleLogout();
            setMode('admin-login');
            return;
          }
          const errText = await res.text();
          showToast(`Error al actualizar servicio (${res.status}): ${errText}`);
          return;
        }

        setVehicles((prev) =>
          prev.map((v) =>
            v.id !== activeVehicle.id
              ? v
              : {
                  ...v,
                  logs: v.logs
                    .map((l) =>
                      l.id === editingLogId
                        ? {
                            ...l,
                            fecha: logForm.fecha,
                            kilometraje: kmNum,
                            servicio: logForm.servicio.trim(),
                            notas: logForm.notas.trim()
                          }
                        : l
                    )
                    .sort((a, b) => {
                      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
                      return (Number(b.kilometraje) || 0) - (Number(a.kilometraje) || 0);
                    })
                }
          )
        );
        showToast('Mantenimiento actualizado');
      } else {
        const res = await authenticatedFetch(`${SUPABASE_URL}/rest/v1/maintenance_logs`, {
          method: 'POST',
          headers: {
            Prefer: 'return=representation'
          },
          body: JSON.stringify({
            vehicle_id: activeVehicle.id,
            fecha: logForm.fecha,
            kilometraje: kmNum,
            servicio: logForm.servicio.trim(),
            notas_publicas: logForm.notas.trim()
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          showToast(`Error al guardar servicio (${res.status}): ${errText}`);
          return;
        }
        const inserted = await res.json();
        const saved = inserted[0];

        const newLog = {
          id: saved.id,
          fecha: saved.fecha,
          kilometraje: saved.kilometraje,
          servicio: saved.servicio,
          notas: saved.notas_publicas || ''
        };

        setVehicles((prev) =>
          prev.map((v) =>
            v.id !== activeVehicle.id
              ? v
              : {
                  ...v,
                  logs: [newLog, ...v.logs].sort((a, b) => {
                    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
                    return (Number(b.kilometraje) || 0) - (Number(a.kilometraje) || 0);
                  })
                }
          )
        );
        showToast('Nuevo mantenimiento guardado en la nube');
      }

      if (kmNum > 0) {
        try {
          localStorage.setItem(
            `tm_last_km_${activeVehicle.id}`,
            JSON.stringify({ km: kmNum, ts: Date.now() })
          );
        } catch {
          // ignorar errores de localStorage
        }
      }

      setShowLogForm(false);
      setEditingLogId(null);
    } catch (err) {
      showToast(`Error de conexión: ${err?.message || err}`);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === 'vehicle') {
        const res = await authenticatedFetch(
          `${SUPABASE_URL}/rest/v1/vehicles?id=eq.${confirmDelete.id}`,
          {
            method: 'DELETE'
          }
        );
        if (!res.ok) throw new Error('Error al eliminar vehículo');

        const remaining = vehicles.filter((v) => v.id !== confirmDelete.id);
        setVehicles(remaining);
        if (activeVehicleId === confirmDelete.id && remaining.length > 0) {
          setActiveVehicleId(remaining[0].id);
        }
        showToast('Vehículo eliminado');
      } else if (confirmDelete.type === 'log' && activeVehicle) {
        const res = await authenticatedFetch(
          `${SUPABASE_URL}/rest/v1/maintenance_logs?id=eq.${confirmDelete.id}`,
          {
            method: 'DELETE'
          }
        );
        if (!res.ok) throw new Error('Error al eliminar registro');

        setVehicles((prev) =>
          prev.map((v) =>
            v.id === activeVehicle.id
              ? { ...v, logs: v.logs.filter((l) => l.id !== confirmDelete.id) }
              : v
          )
        );
        showToast('Registro de mantenimiento eliminado');
      }
    } catch {
      showToast('Error al eliminar. Verificá tu sesión.');
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleScanLookup = (e) => {
    e.preventDefault();
    const raw = scanInput.trim();
    if (!raw) return;

    let code = raw;
    try {
      if (raw.includes('?v=')) {
        const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
        code = url.searchParams.get('v') || raw;
      }
    } catch {
      // keep raw
    }

    const q = code.toLowerCase();
    const found = vehicles.find(
      (v) => v.id.toLowerCase() === q || v.patente.toLowerCase() === q
    );

    if (found) {
      setActiveVehicleId(found.id);
      setShowScanModal(false);
      setScanInput('');
      openNewLogForm();
      showToast(`Vehículo ${found.patente} encontrado`);
    } else {
      showToast('No se encontró ningún vehículo con ese QR o patente');
    }
  };

  const handleCopyQrLink = async () => {
    if (!activeVehicle) return;
    try {
      await navigator.clipboard.writeText(getVehicleUrl(activeVehicle.id));
      setCopiedLink(true);
      showToast('Link copiado para pegar en NIIMBOT');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      showToast('No se pudo copiar el link');
    }
  };

  const handleDownloadLabelJpg = () => {
    if (!activeVehicle) return;

    const drawRoundedRect = (c, x, y, w, h, r) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    };

    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');

    // Fondo blanco puro
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Marco redondeado exterior en negro puro (compatible con todos los celulares)
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    drawRoundedRect(ctx, 14, 14, canvas.width - 28, canvas.height - 28, 28);
    ctx.stroke();

    // Franja superior negra con título protagonista ocupando todo el ancho
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(14 + 26, 14);
    ctx.lineTo(canvas.width - 14 - 26, 14);
    ctx.quadraticCurveTo(canvas.width - 14, 14, canvas.width - 14, 14 + 26);
    ctx.lineTo(canvas.width - 14, 14 + 134);
    ctx.lineTo(14, 14 + 134);
    ctx.lineTo(14, 14 + 26);
    ctx.quadraticCurveTo(14, 14, 14 + 26, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HISTORIAL DE MANTENIMIENTO', canvas.width / 2, 82, canvas.width - 56);

    // --- Columna Izquierda (50%): Modelo, Patente, Línea y Logo Taller Málaga ocupando todo el alto ---
    const lx = 32;
    const leftWidth = 482;
    const leftCenterX = lx + leftWidth / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000000';

    // Modelo del vehículo (centrado y más grande)
    ctx.font = '900 58px sans-serif';
    ctx.fillText(activeVehicle.modelo.slice(0, 17), leftCenterX, 224, leftWidth);

    // Patente (centrada y gigante ocupando todo el ancho izquierdo)
    ctx.font = '900 88px monospace';
    ctx.fillText(activeVehicle.patente, leftCenterX, 332, leftWidth);

    // Línea divisoria horizontal
    ctx.fillStyle = '#000000';
    ctx.fillRect(lx, 356, leftWidth - 4, 8);

    // Silueta deportiva original de Taller Málaga (en negro puro para térmica)
    ctx.save();
    ctx.translate(lx, 372);
    ctx.scale(1.85, 1.6);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 26);
    ctx.bezierCurveTo(14, 31, 20, 35, 28, 34);
    ctx.bezierCurveTo(48, 31, 78, 16, 112, 11);
    ctx.bezierCurveTo(136, 7.5, 152, 11, 168, 20);
    ctx.bezierCurveTo(180, 26.5, 189, 31, 202, 32);
    ctx.bezierCurveTo(222, 33.5, 238, 38, 254, 46);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 33);
    ctx.bezierCurveTo(16, 40, 24, 44, 36, 42);
    ctx.bezierCurveTo(68, 38, 118, 39, 172, 40);
    ctx.bezierCurveTo(202, 40.5, 224, 42, 246, 49);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(78, 27);
    ctx.bezierCurveTo(94, 18, 116, 14, 138, 16);
    ctx.bezierCurveTo(150, 17, 160, 22, 170, 29);
    ctx.bezierCurveTo(144, 29, 108, 30, 78, 27);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(244, 47, 8, 3.8, (20 * Math.PI) / 180, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Texto "Taller Málaga" bien grande centrado ocupando todo el ancho izquierdo
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.font = '900 58px sans-serif';
    ctx.fillText('Taller Málaga', leftCenterX, 548, leftWidth);

    // --- Columna Derecha (50%): QR ocupando toda la mitad derecha ---
    const qrSize = 420;
    const qrX = 536;
    const qrY = 152;

    const qrImg = new Image();
    qrImg.crossOrigin = 'anonymous';
    qrImg.onload = () => {
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      const fileName = `etiqueta-${activeVehicle.patente.replace(/\s+/g, '')}.jpg`;

      const fallbackDownload = () => {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        const link = document.createElement('a');
        link.download = fileName;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('Tarjeta JPG descargada en tu galería');
      };

      if (canvas.toBlob) {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              fallbackDownload();
              return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = fileName;
            link.href = url;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast('Tarjeta JPG descargada en tu galería');
          },
          'image/jpeg',
          0.95
        );
      } else {
        fallbackDownload();
      }
    };
    qrImg.onerror = () => {
      showToast('No se pudo generar el JPG. Probá de nuevo.');
    };
    qrImg.src = getQrImageUrl(activeVehicle.id, 440);
  };

  if (mode === 'admin-login' && !isAdminLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 p-6 text-white text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500 text-slate-900 mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-black tracking-tight">Panel Administrador</h2>
            <p className="text-slate-400 text-xs mt-1">Taller Málaga - AutoTrack QR</p>
          </div>
          <form onSubmit={handleLogin} className="p-6 space-y-4">
            {loginError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                placeholder="Tu correo de administrador"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold py-3 rounded-lg transition cursor-pointer"
            >
              {isLoggingIn ? 'Verificando...' : 'Iniciar Sesión'}
            </button>

            <button
              type="button"
              onClick={() => setMode('client')}
              className="w-full text-sm text-slate-500 hover:text-slate-800 py-2 font-semibold cursor-pointer"
            >
              ← Volver a la vista de cliente
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-5 py-3 rounded-full shadow-xl text-sm font-semibold flex items-center gap-2 border border-slate-700">
          <Check className="w-4 h-4 text-amber-400" />
          <span>{toast}</span>
        </div>
      )}

      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TallerLogo className="w-16 h-8 shrink-0" />
            <div>
              <h1 className="text-base sm:text-lg font-black tracking-tight leading-none">
                TALLER MÁLAGA
              </h1>
              <p className="text-[11px] text-amber-400 font-bold tracking-wider uppercase mt-0.5">
                Lomas de Tafí
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchVehiclesFromSupabase}
              title="Actualizar datos"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>

            {mode === 'admin' && isAdminLoggedIn ? (
              <>
                <button
                  onClick={() => setMode('client')}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span className="hidden sm:inline">Vista Cliente</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-lg bg-red-600/90 hover:bg-red-600 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => (isAdminLoggedIn ? setMode('admin') : setMode('admin-login'))}
                className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Panel Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        {mode === 'admin' && isAdminLoggedIn && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowScanModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-black text-sm flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <ScanLine className="w-4 h-4" />
                  Escanear / Buscar QR
                </button>
                <button
                  onClick={() => setShowAddVehicleModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Nuevo Vehículo
                </button>
                {activeVehicle && (
                  <button
                    onClick={() => setShowQRModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    Etiqueta QR (NIIMBOT)
                  </button>
                )}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar patente o modelo..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {filteredVehicles.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {filteredVehicles.map((v) => {
                  const selected = activeVehicle && v.id === activeVehicle.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => setActiveVehicleId(v.id)}
                      className={`shrink-0 px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="font-black text-xs tracking-wide">{v.patente}</div>
                      <div className={`text-[11px] truncate max-w-[140px] ${selected ? 'text-amber-400' : 'text-slate-500'}`}>
                        {v.modelo}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {loadingData && vehicles.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-sm">
            <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-3" />
            <p className="text-slate-600 font-semibold">Cargando historial desde la nube...</p>
          </div>
        ) : !activeVehicle ? (
          <div className="bg-white rounded-2xl p-8 sm:p-12 text-center border border-slate-200 shadow-sm max-w-xl mx-auto space-y-4">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 mx-auto">
              <QrCode className="w-8 h-8" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              {mode === 'admin'
                ? 'No hay vehículos cargados'
                : 'Tu historial está disponible en el taller'}
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {mode === 'admin'
                ? 'Tocá "Nuevo Vehículo" para cargar el primero.'
                : 'Estamos actualizando nuestras etiquetas QR. En tu próxima visita te reimprimimos la nueva etiqueta sin cargo para que puedas ver tu historial directo desde el celular.'}
            </p>
            {mode !== 'admin' && (
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href="https://wa.me/5493816166051?text=Hola%20Edgardo%2C%20escanee%20el%20QR%20viejo%20de%20mi%20auto%20y%20quiero%20reimprimir%20la%20etiqueta"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center gap-2 transition shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  Consultar por WhatsApp
                </a>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                      {activeVehicle.modelo}
                    </h2>
                    <span className="inline-flex items-center px-3 py-1 rounded-lg bg-white text-slate-900 font-mono font-black text-lg sm:text-xl tracking-widest border-2 border-slate-300 shadow-sm">
                      {activeVehicle.patente}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <User className="w-4 h-4 text-amber-400" />
                      {activeVehicle.cliente}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-xs bg-slate-800 px-2.5 py-0.5 rounded-full">
                      <QrCode className="w-3.5 h-3.5 text-amber-400" />
                      {activeVehicle.id}
                    </span>
                  </div>
                </div>

                {mode === 'admin' && isAdminLoggedIn && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={openNewLogForm}
                      className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-black text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Agregar Servicio
                    </button>
                    <button
                      onClick={() =>
                        setConfirmDelete({
                          type: 'vehicle',
                          id: activeVehicle.id,
                          label: `${activeVehicle.modelo} (${activeVehicle.patente})`
                        })
                      }
                      title="Eliminar vehículo"
                      className="p-3 rounded-xl bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-slate-100 bg-slate-50 border-t border-slate-200">
                <div className="p-4 text-center">
                  <div className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                    Servicios registrados
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {activeVehicle.logs.length}
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                    Último kilometraje
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {activeVehicle.logs[0] ? formatKm(activeVehicle.logs[0].kilometraje) : '-'}
                  </div>
                </div>
                <div className="p-4 text-center col-span-2 sm:col-span-1 border-t sm:border-t-0 border-slate-100">
                  <div className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                    Última visita
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {activeVehicle.logs[0] ? formatDate(activeVehicle.logs[0].fecha) : '-'}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-amber-500" />
                  Historial de Mantenimiento
                </h3>
              </div>

              {activeVehicle.logs.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-500">
                  Todavía no hay servicios registrados para este vehículo.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeVehicle.logs.map((log) => (
                    <div
                      key={log.id}
                      className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm hover:border-amber-300 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                              <Calendar className="w-3.5 h-3.5 text-amber-600" />
                              {formatDate(log.fecha)}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              <Gauge className="w-3.5 h-3.5" />
                              {formatKm(log.kilometraje)}
                            </span>
                          </div>
                          <h4 className="text-base sm:text-lg font-black text-slate-900 whitespace-pre-line">
                            {log.servicio}
                          </h4>
                          {log.notas && (
                            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                              {log.notas}
                            </p>
                          )}
                        </div>

                        {mode === 'admin' && isAdminLoggedIn && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => openEditLogForm(log)}
                              title="Editar registro"
                              className="p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  type: 'log',
                                  id: log.id,
                                  label: `${log.servicio} (${formatDate(log.fecha)})`
                                })
                              }
                              title="Eliminar registro"
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="py-8 text-center text-xs text-slate-500 border-t border-slate-200 bg-white mt-8">
        <div className="max-w-5xl mx-auto px-4 space-y-4">
          <div className="space-y-1">
            <p className="text-sm font-black text-slate-900">Edgardo Javier Garcia</p>
            <p className="text-xs text-slate-500">
              ¿Necesitás un turno o consulta? Comunicate directo:
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href="https://wa.me/5493816166051?text=Hola%20Edgardo%2C%20te%20consulto%20por%20mi%20veh%C3%ADculo"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </a>
            <a
              href="tel:+5493816166051"
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 transition shadow-sm"
            >
              <Phone className="w-4 h-4" />
              381 616-6051
            </a>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Lomas+Sector+14+M10+C14,+Lomas+de+Tafi,+Tucuman"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-black text-xs flex items-center gap-2 transition shadow-sm"
            >
              <MapPin className="w-4 h-4" />
              Cómo llegar
            </a>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 pt-1">
            <p className="flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Horarios de atención: 17:00 a 21:30 hs</span>
            </p>
            <p className="flex items-center justify-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Lomas Sector 14 M10 C14, Lomas de Tafí</span>
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-1">
            <p className="text-slate-600">
              Registro digital gestionado exclusivamente por <span className="font-black text-slate-900">Taller Málaga</span>.
            </p>
            {activeVehicle && (
              <p className="text-[11px] font-mono text-slate-400">
                ID de ficha: {activeVehicle.id}
              </p>
            )}
          </div>
        </div>
      </footer>

      {showScanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-black flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-amber-400" />
                Escanear o Buscar Vehículo
              </h3>
              <button onClick={() => setShowScanModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-square max-h-64 w-full flex items-center justify-center">
                <video ref={videoRef} className="w-full h-full object-cover" muted />
                <canvas ref={canvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-8 border-2 border-amber-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>

              {cameraError && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold text-center">
                  {cameraError}
                </div>
              )}

              <form onSubmit={handleScanLookup} className="space-y-3 pt-1 border-t border-slate-100">
                <p className="text-xs text-slate-500 text-center">
                  Apuntá la cámara al QR o ingresá la patente / código manualmente:
                </p>
                <input
                  type="text"
                  placeholder="Patente o código QR..."
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-black cursor-pointer"
                >
                  Abrir Historial
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {showAddVehicleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-black flex items-center gap-2">
                <Car className="w-5 h-5 text-amber-400" />
                Nuevo Vehículo
              </h3>
              <button onClick={() => setShowAddVehicleModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddVehicle} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Modelo / Marca *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Toyota Hilux 2.8"
                  value={newVehicle.modelo}
                  onChange={(e) => setNewVehicle({ ...newVehicle, modelo: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Patente *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: AD 412 KM"
                  value={newVehicle.patente}
                  onChange={(e) => setNewVehicle({ ...newVehicle, patente: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Cliente</label>
                <input
                  type="text"
                  placeholder="Nombre del dueño"
                  value={newVehicle.cliente}
                  onChange={(e) => setNewVehicle({ ...newVehicle, cliente: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black cursor-pointer"
              >
                Guardar Vehículo
              </button>
            </form>
          </div>
        </div>
      )}

      {showLogForm && activeVehicle && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-black">
                {editingLogId ? 'Editar Servicio' : 'Nuevo Servicio'} — {activeVehicle.patente}
              </h3>
              <button onClick={() => setShowLogForm(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveLog} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={logForm.fecha}
                    onChange={(e) => setLogForm({ ...logForm, fecha: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Kilometraje</label>
                  <input
                    type="number"
                    placeholder="Ej: 120000"
                    value={logForm.kilometraje}
                    onChange={(e) => setLogForm({ ...logForm, kilometraje: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Servicio realizado *</label>
                <textarea
                  rows={3}
                  required
                  placeholder={"Ej:\n2 extremos\n2 axiales"}
                  value={logForm.servicio}
                  onChange={(e) => setLogForm({ ...logForm, servicio: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Notas públicas para el cliente</label>
                <textarea
                  rows={3}
                  placeholder="Detalles, marca de aceite, próximo servicio recomendado..."
                  value={logForm.notas}
                  onChange={(e) => setLogForm({ ...logForm, notas: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-black cursor-pointer"
              >
                {editingLogId ? 'Actualizar Registro' : 'Guardar en el Historial'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showQRModal && activeVehicle && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-black flex items-center gap-2">
                <QrCode className="w-5 h-5 text-amber-400" />
                Etiqueta QR — NIIMBOT (50×30mm)
              </h3>
              <button onClick={() => setShowQRModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="border-2 border-slate-900 rounded-xl overflow-hidden bg-white">
                <div className="bg-slate-900 text-white text-center py-2.5 px-2">
                  <div className="text-base sm:text-lg font-black tracking-tight uppercase leading-none">
                    HISTORIAL DE MANTENIMIENTO
                  </div>
                </div>
                <div className="grid grid-cols-2 items-center gap-2 p-2">
                  <div className="min-w-0 flex flex-col justify-between h-full py-0.5 space-y-1 text-center">
                    <div className="text-xl sm:text-2xl font-black text-slate-900 truncate leading-tight">
                      {activeVehicle.modelo}
                    </div>
                    <div className="font-mono font-black text-3xl text-slate-900 tracking-wide leading-none">
                      {activeVehicle.patente}
                    </div>
                    <div className="border-t-2 border-slate-900 pt-1">
                      <TallerLogo className="w-full h-10" dark />
                      <div className="text-lg font-black text-slate-900 leading-none text-center">
                        Taller <span className="italic">Málaga</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-center">
                    <img
                      src={getQrImageUrl(activeVehicle.id, 240)}
                      alt={`QR ${activeVehicle.patente}`}
                      className="w-full max-w-[170px] aspect-square object-contain"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={handleDownloadLabelJpg}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Download className="w-5 h-5" />
                Descargar Tarjeta en JPG
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleCopyQrLink}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  {copiedLink ? 'Copiado' : 'Copiar Link'}
                </button>
                <button
                  onClick={() => window.print()}
                  className="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir directo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="text-lg font-black text-slate-900">¿Confirmar eliminación?</h3>
            <p className="text-sm text-slate-600">
              Se eliminará permanentemente: <span className="font-bold text-slate-900">{confirmDelete.label}</span>.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={executeDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

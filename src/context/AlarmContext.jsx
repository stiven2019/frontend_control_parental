import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { localDay, todayStr } from '../utils/dates';
import { doseTimesOn, isRepeating, occursOn } from '../utils/recurrence';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import {
  TONES,
  startAlarmLoop,
  stopAlarmLoop,
  testAlarmSound,
  playAlarmPulse,
  unlockAudio,
  primeAudio,
} from '../utils/soundAlarm';
import {
  subscribeToPushNotifications,
  triggerServerPushTest,
  isPushSupported,
  askNotificationPermission,
  isIOS,
  isStandalone,
} from '../utils/pushNotifications';


const STORAGE_PREFS_KEY = 'mibebe_alarm_prefs';
const STORAGE_ACK_KEY = 'mibebe_alarm_acknowledged';
export const STORAGE_ALBUM_SEEN_KEY = 'mibebe_album_seen';
const STORAGE_BELL_SEEN_KEY = 'mibebe_bell_seen';
// Los datos se piden al servidor como maximo una vez por minuto; las alarmas se revisan cada 12 s con lo ya descargado
const DATA_TTL_MS = 60 * 1000;

const DEFAULT_PREFS = {
  soundEnabled: true,
  selectedTone: 'chime_suave',
  volume: 0.8,
  advanceNoticeMinutes: 15, // 0 = solo al momento, 5, 15, 30
};

// Identifica una alarma concreta: un medicamento puede tener varias tomas el mismo día
const eventKey = (prefix, e) => `${prefix}_${e.type}_${e.id}_${e.date}_${e.time || 'allday'}`;

// Avisos de la campanita ya vistos hoy (al abrirla o al cerrar la alerta)
function loadBellSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_BELL_SEEN_KEY) || 'null');
    if (saved?.day === todayStr(new Date()) && Array.isArray(saved.keys)) return new Set(saved.keys);
  } catch { /* sin almacenamiento */ }
  return new Set();
}

const AlarmContext = createContext(null);

export function AlarmProvider({ children }) {
  const { user } = useAuth();

  // Preferencias guardadas
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PREFS_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  // Estado de la alarma actualmente sonando
  const [activeAlarm, setActiveAlarm] = useState(null);

  // Lista consolidada de eventos próximos para el panel
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [bellSeen, setBellSeen] = useState(loadBellSeen);
  const bellDayRef = useRef(todayStr(new Date()));
  const dataRef = useRef({ at: 0, reminders: [], medications: [], controls: [], albumNews: null });

  const markEventsSeen = useCallback((items) => {
    const list = (items || []).filter(Boolean);
    if (!list.length) return;
    setBellSeen((prev) => {
      const day = todayStr(new Date());
      // Al cambiar de dia se empieza de cero
      const next = new Set(bellDayRef.current === day ? prev : []);
      bellDayRef.current = day;
      list.forEach((e) => next.add(eventKey('bell', e)));
      try { localStorage.setItem(STORAGE_BELL_SEEN_KEY, JSON.stringify({ day, keys: [...next] })); } catch { /* sin almacenamiento */ }
      return next;
    });
  }, []);
  const unseenCount = upcomingEvents.filter((e) => !bellSeen.has(eventKey('bell', e))).length;

  // Permiso de notificaciones del sistema
  const [hasNotificationPermission, setHasNotificationPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );

  // Estado de suscripción push en segundo plano
  const [isPushActive, setIsPushActive] = useState(false);

  // Cuenta regresiva para prueba con retardo (permite probar fuera de la app)
  const [testCountdown, setTestCountdown] = useState(null);

  // Referencias para timers, Web Worker y título
  const acknowledgedRef = useRef(new Map());
  const workerRef = useRef(null);
  const memoriesRef = useRef({ key: null, data: null });
  const titleFlashTimerRef = useRef(null);
  const originalTitleRef = useRef(typeof document !== 'undefined' ? document.title : 'Mi Bebé');

  // Guardar cambios de preferencias
  const updatePrefs = useCallback((newPrefs) => {
    setPrefs((prev) => {
      const updated = { ...prev, ...newPrefs };
      try {
        localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(updated));
      } catch (e) {
        console.error('Error saving alarm prefs', e);
      }
      return updated;
    });
  }, []);

  // Cargar registro de reconocidos desde localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACK_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const map = new Map();
        const now = Date.now();
        // Limpiar elementos de más de 24 horas
        Object.entries(parsed).forEach(([k, timestamp]) => {
          if (now - timestamp < 24 * 60 * 60 * 1000) {
            map.set(k, timestamp);
          }
        });
        acknowledgedRef.current = map;
      }
    } catch {
      acknowledgedRef.current = new Map();
    }
  }, []);

  const saveAcknowledged = (key, timestamp = Date.now()) => {
    acknowledgedRef.current.set(key, timestamp);
    try {
      const obj = Object.fromEntries(acknowledgedRef.current);
      localStorage.setItem(STORAGE_ACK_KEY, JSON.stringify(obj));
    } catch (e) {
      console.error(e);
    }
  };

  // Solicitar permiso de notificaciones del navegador y registrar Web Push en segundo plano
  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    try {
      const result = await askNotificationPermission();
      const granted = result === 'granted';
      setHasNotificationPermission(granted);

      if (granted && user) {
        try {
          const sub = await subscribeToPushNotifications();
          setIsPushActive(Boolean(sub));
        } catch (subErr) {
          console.warn('No se pudo registrar Web Push tras permiso:', subErr);
        }
      }
      return granted;
    } catch (e) {
      console.error('Error requesting notification permission', e);
      return false;
    }
  }, [user]);

  // Si el usuario ya había otorgado permiso previamente, asegurar suscripción Push al iniciar sesión
  useEffect(() => {
    if (user && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      subscribeToPushNotifications().then((sub) => {
        if (sub) setIsPushActive(true);
      }).catch(() => {});
    }
  }, [user]);

  // Enviar notificación del sistema (compatible con Service Worker en Android/PC y fallback nativo)
  const sendSystemNotification = useCallback(async (title, options = {}) => {
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const defaultOptions = {
      icon: '/icon-192.png',
      badge: '/badge-72.png',
      requireInteraction: true,
      silent: false,
      vibrate: [300, 150, 300, 150, 450],
      data: { url: options.url || '/recordatorios' },
      ...options,
    };

    // 1. Prioridad: Service Worker (imprescindible en Android y para notificaciones en segundo plano)
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, defaultOptions);
          return;
        }
      } catch (swErr) {
        console.warn('Fallo en Service Worker showNotification, intentando constructor nativo:', swErr);
      }
    }


    // 2. Fallback estándar para escritorio
    try {
      const notif = new Notification(title, defaultOptions);
      notif.onclick = () => {
        try {
          window.focus();
        } catch (_) {}
        notif.close();
      };
    } catch (e) {
      console.error('Error enviando notificación del sistema:', e);
    }
  }, []);


  // Parar el parpadeo del título
  const stopTitleFlashing = useCallback(() => {
    if (titleFlashTimerRef.current) {
      clearInterval(titleFlashTimerRef.current);
      titleFlashTimerRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.title = originalTitleRef.current || 'Mi Bebé';
    }
  }, []);

  // Iniciar parpadeo del título en la barra de tareas / pestaña
  const startTitleFlashing = useCallback((alarmTitle) => {
    stopTitleFlashing();
    if (typeof document === 'undefined') return;
    originalTitleRef.current = document.title;
    let toggle = false;
    titleFlashTimerRef.current = setInterval(() => {
      toggle = !toggle;
      document.title = toggle ? `🔔 ¡ALARMA! ${alarmTitle}` : `⏰ Mi Bebé`;
    }, 1000);
  }, [stopTitleFlashing]);

  // Disparar alarma sonora, modal y notificación en segundo plano
  const triggerAlarm = useCallback((alarmData) => {
    setActiveAlarm(alarmData);
    unlockAudio();

    // Iniciar bucle sonoro
    if (prefs.soundEnabled) {
      startAlarmLoop(prefs.selectedTone, prefs.volume);
      // Solicitar al Web Worker que envíe pulsos sonoros constantes sin verse afectado por el throttling
      if (workerRef.current) {
        workerRef.current.postMessage({ action: 'start_alarm_pulse' });
      }
    }

    // Parpadeo visual en pestaña
    startTitleFlashing(alarmData.title);

    // Notificación del sistema que salta sobre cualquier ventana o escritorio
    const tag = `alarm_${alarmData.id}_${alarmData.type}`;
    sendSystemNotification(alarmData.title, {
      body: alarmData.subtitle || `Recordatorio: ${alarmData.time || 'ahora'}`,
      tag,
      requireInteraction: true,
    });
  }, [prefs.soundEnabled, prefs.selectedTone, prefs.volume, sendSystemNotification, startTitleFlashing]);

  // Silenciar y descartar alarma activa
  const dismissAlarm = useCallback(() => {
    stopAlarmLoop();
    stopTitleFlashing();
    if (workerRef.current) {
      workerRef.current.postMessage({ action: 'stop_alarm_pulse' });
    }
    if (activeAlarm) {
      // Silenciar el aviso anticipado no apaga la alarma de la hora exacta
      if (!activeAlarm.isUpcoming) saveAcknowledged(eventKey('ack', activeAlarm));
      markEventsSeen([activeAlarm]);
      // "Quitar alarma": el recordatorio se cierra y queda en el calendario como evento pasado
      if (activeAlarm.type === 'recordatorio' && activeAlarm.isDueNow && !String(activeAlarm.id).startsWith('test_')) {
        api.dismissReminder(activeAlarm.id, activeAlarm.date).catch(() => {});
      }
      setActiveAlarm(null);
    }
  }, [activeAlarm, stopTitleFlashing, markEventsSeen]);

  // Posponer alarma por X minutos (por defecto 5 minutos)
  const snoozeAlarm = useCallback((minutes = 5) => {
    stopAlarmLoop();
    stopTitleFlashing();
    if (workerRef.current) {
      workerRef.current.postMessage({ action: 'stop_alarm_pulse' });
    }
    if (activeAlarm) {
      const wakeTime = Date.now() + minutes * 60 * 1000;
      saveAcknowledged(eventKey('snooze', activeAlarm), wakeTime);
      markEventsSeen([activeAlarm]);
      setActiveAlarm(null);
    }
  }, [activeAlarm, stopTitleFlashing, markEventsSeen]);

  // Completar acción asociada (ej. marcar medicamento como tomado o recordatorio completado)
  const completeAlarmAction = useCallback(async (alarm) => {
    stopAlarmLoop();
    stopTitleFlashing();
    if (workerRef.current) {
      workerRef.current.postMessage({ action: 'stop_alarm_pulse' });
    }
    const target = alarm || activeAlarm;
    if (!target) return;

    try {
      if (target.type === 'recordatorio') {
        await api.completeReminder(target.id, target.date);
      } else if (target.type === 'medicamento') {
        await api.markMedicationTaken(target.id);
      }
    } catch (err) {
      console.error('Error completing alarm item', err);
    }

    saveAcknowledged(eventKey('ack', target));
    markEventsSeen([target]);
    setActiveAlarm(null);
  }, [activeAlarm, stopTitleFlashing, markEventsSeen]);

  // Función para probar la alarma de inmediato
  const testAlarm = useCallback(() => {
    unlockAudio();
    const mockAlarm = {
      id: 'test_demo_' + Date.now(),
      type: 'recordatorio',
      icon: '⏰',
      title: '¡Prueba de Alarma Sonora!',
      subtitle: 'Así sonarán tus recordatorios aunque estés fuera de la aplicación.',
      date: todayStr(),
      time: new Date().toTimeString().slice(0, 5),
      isDueNow: true,
      categoryLabel: 'Prueba de Sistema',
    };
    triggerAlarm(mockAlarm);
  }, [triggerAlarm]);

  // Probar alarma con retardo de 5 segundos para que la usuaria pueda minimizar y verificar fuera de la app
  const testAlarmWithDelay = useCallback((delaySeconds = 5) => {
    unlockAudio();
    requestNotificationPermission();
    setTestCountdown(delaySeconds);

    let left = delaySeconds;
    const interval = setInterval(() => {
      left -= 1;
      setTestCountdown(left);
      if (left <= 0) {
        clearInterval(interval);
        setTestCountdown(null);
        testAlarm();
      }
    }, 1000);
  }, [testAlarm, requestNotificationPermission]);

  // Probar Notificación Push real desde el servidor (funciona incluso con la app/navegador cerrado)
  const testBackgroundPush = useCallback(async (delaySeconds = 4) => {
    try {
      const granted = await requestNotificationPermission();
      if (!granted) {
        alert('Por favor concede permiso de notificaciones en tu navegador para activar las alertas en segundo plano.');
        return false;
      }

      setTestCountdown(delaySeconds);
      let left = delaySeconds;
      const interval = setInterval(() => {
        left -= 1;
        setTestCountdown(left);
        if (left <= 0) {
          clearInterval(interval);
          setTestCountdown(null);
        }
      }, 1000);

      await triggerServerPushTest(delaySeconds);
      return true;
    } catch (err) {
      console.error('Error enviando prueba de push:', err);
      setTestCountdown(null);
      return false;
    }
  }, [requestNotificationPermission]);


  // Los recuerdos del álbum cambian una vez al día: no se piden en cada revisión
  const loadMemories = useCallback(async (userId, today) => {
    const key = `${userId}_${today}`;
    if (memoriesRef.current.key !== key) {
      memoriesRef.current = { key, data: null };
      try {
        memoriesRef.current.data = await api.getMemoriesToday();
      } catch { /* sin acceso al álbum o sin conexión: no se muestra el aviso */ }
    }
    return memoriesRef.current.data;
  }, []);

  // Chequeo de alarmas y sincronización de eventos próximos
  const checkAlarms = useCallback(async ({ refresh = false } = {}) => {
    if (!user) return;

    try {
      // Fecha de la ultima visita al album (para avisar de recuerdos nuevos subidos por otros)
      let albumSeen = null;
      try { albumSeen = localStorage.getItem(STORAGE_ALBUM_SEEN_KEY); } catch (_) { albumSeen = null; }
      if (!albumSeen) {
        albumSeen = new Date().toISOString();
        try { localStorage.setItem(STORAGE_ALBUM_SEEN_KEY, albumSeen); } catch (_) { /* sin almacenamiento */ }
      }

      const cache = dataRef.current;
      const stale = cache.userId !== user.id || Date.now() - cache.at > DATA_TTL_MS;
      if (cache.pending && !refresh) {
        // Ya hay una consulta en curso: se espera esa en vez de repetirla
        await cache.pending;
      } else if (refresh || stale) {
        const pending = Promise.allSettled([
          api.listReminders(),
          api.listMedications(),
          api.listControls(),
          api.getAlbumNews(albumSeen),
        ]);
        cache.pending = pending;
        const [remindersRes, medsRes, controlsRes, albumRes] = await pending;
        const previous = cache.userId === user.id ? cache : { reminders: [], medications: [], controls: [], albumNews: null };
        // Si una consulta falla se conserva lo ultimo que llego
        const keep = (res, old) => (res.status === 'fulfilled' ? res.value.items || [] : old);
        dataRef.current = {
          userId: user.id,
          at: Date.now(),
          pending: null,
          reminders: keep(remindersRes, previous.reminders),
          medications: keep(medsRes, previous.medications),
          controls: keep(controlsRes, previous.controls),
          albumNews: albumRes.status === 'fulfilled' ? albumRes.value : previous.albumNews,
        };
      }
      const { reminders, medications, controls } = dataRef.current;

      const now = new Date();
      const today = todayStr(now);
      const yesterday = todayStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

      const upcoming = [];
      const events = [];

      const { albumNews } = dataRef.current;
      if (albumNews && albumNews.count > 0) {
        upcoming.push({
          // El numero en el id: si llegan mas fotos, el aviso vuelve a contar como nuevo
          id: `album_news_${albumNews.count}`,
          type: 'album',
          icon: '+',
          title: 'Nuevos recuerdos en el álbum',
          subtitle: `${albumNews.count} ${albumNews.count === 1 ? 'foto nueva' : 'fotos nuevas'} desde tu última visita`,
          date: today,
          time: null,
          categoryLabel: 'Álbum',
        });
      }

      const memories = await loadMemories(user.id, today);
      if (memories?.items?.length) {
        upcoming.push({
          id: 'album_memory',
          type: 'album',
          icon: '📷',
          title: memories.title,
          subtitle: memories.items[0].text,
          date: today,
          time: null,
          categoryLabel: 'Álbum',
        });
      }

      // Se revisa también el día anterior: una alarma de las 23:58 puede sonar pasada la medianoche
      [today, yesterday].forEach((day) => {
        reminders.forEach((r) => {
          if (r.completed || r.closedAt || !occursOn(r, day)) return;
          if (isRepeating(r) && r.lastDoneDate && r.lastDoneDate >= day) return;
          events.push({
            id: r.id,
            type: 'recordatorio',
            icon: '⏰',
            title: r.title,
            subtitle: r.notes || 'Recordatorio pendiente',
            date: day,
            time: r.time ? r.time.slice(0, 5) : null,
            categoryLabel: 'Recordatorio',
            graceMinutes: 15,
            silent: r.notify === false || !r.time,
          });
        });

        medications.forEach((m) => {
          doseTimesOn(m, day).forEach((time) => events.push({
            id: m.id,
            type: 'medicamento',
            icon: '💊',
            title: `Tomar ${m.name}`,
            subtitle: [m.dose, m.frequency].filter(Boolean).join(' · '),
            date: day,
            time,
            categoryLabel: 'Medicamento / Vitamina',
            graceMinutes: 20,
          }));
        });

        controls.forEach((c) => {
          if (c.date !== day && c.nextAppointment !== day) return;
          events.push({
            id: c.id,
            type: 'control',
            icon: '🩺',
            title: 'Control Médico Prenatal',
            subtitle: `${c.doctorName ? `Con ${c.doctorName}` : ''} ${c.place ? `en ${c.place}` : ''}`.trim(),
            date: day,
            time: c.time ? c.time.slice(0, 5) : '09:00',
            categoryLabel: 'Control médico',
            graceMinutes: 30,
          });
        });
      });

      let alarmToTrigger = null;
      events.forEach((event) => {
        if (event.date === today) upcoming.push(event);
        if (event.silent || activeAlarm || alarmToTrigger) return;

        if (acknowledgedRef.current.has(eventKey('ack', event))) return;

        const [h, m] = event.time.split(':').map(Number);
        const day = localDay(event.date);
        const due = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        const minutesLeft = Math.ceil((due - now) / 60000);
        const snoozedUntil = acknowledgedRef.current.get(eventKey('snooze', event));
        if (snoozedUntil) {
          if (Date.now() >= snoozedUntil) {
            acknowledgedRef.current.delete(eventKey('snooze', event));
            alarmToTrigger = { ...event, subtitle: `(Pospuesto) ${event.subtitle}`, ...(minutesLeft > 0 ? { isUpcoming: true, minutesLeft } : { isDueNow: true }) };
          }
          return;
        }
        if (minutesLeft <= 0) {
          if (minutesLeft >= -event.graceMinutes) alarmToTrigger = { ...event, isDueNow: true };
        } else if (minutesLeft <= prefs.advanceNoticeMinutes && !acknowledgedRef.current.has(eventKey('advance', event))) {
          saveAcknowledged(eventKey('advance', event));
          alarmToTrigger = { ...event, isUpcoming: true, minutesLeft, subtitle: `En ${minutesLeft} min · ${event.subtitle}` };
        }
      });

      upcoming.sort((a, b) => (a.time || '23:59').localeCompare(b.time || '23:59'));
      setUpcomingEvents(upcoming);

      if (alarmToTrigger && !activeAlarm) {
        triggerAlarm(alarmToTrigger);
      }
    } catch (err) {
      console.error('Error running alarm check', err);
    }
  }, [user, activeAlarm, prefs.advanceNoticeMinutes, triggerAlarm, loadMemories]);

  // Inicializar Web Worker para garantizar chequeos y sonido constante en segundo plano
  useEffect(() => {
    if (!user) return;

    // El Web Worker es un archivo del mismo origen (public/alarm-worker.js), no un Blob: la CSP usa worker-src 'self'.
    let worker = null;
    try {
      const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
      worker = new Worker(`${base}alarm-worker.js`);
      workerRef.current = worker;

      worker.onmessage = (e) => {
        if (e.data?.type === 'check_tick') {
          checkAlarms();
        } else if (e.data?.type === 'alarm_pulse') {
          // Pulso de sonido desde hilo de fondo
          playAlarmPulse(prefs.selectedTone, prefs.volume);
        }
      };

      // Iniciar chequeo cada 12 segundos
      worker.postMessage({ action: 'start_check', interval: 12000 });
    } catch (err) {
      console.warn('Web Worker no soportado, usando fallback setInterval:', err);
    }

    // Chequeo inicial (si los datos tienen menos de un minuto, se usan esos)
    checkAlarms();

    // Respaldo en el hilo principal solo si el Web Worker no se pudo crear
    const mainInterval = worker ? null : setInterval(() => {
      checkAlarms();
    }, 12000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        unlockAudio();
        checkAlarms({ refresh: true });
      }
    };

    // Moviles: el audio solo se desbloquea tras un gesto tactil; se prepara en el primer toque
    let primed = false;
    const onUserInteraction = () => {
      if (!primed) {
        primed = true;
        primeAudio();
      } else {
        unlockAudio();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointerdown', onUserInteraction, { passive: true });
    window.addEventListener('touchstart', onUserInteraction, { passive: true });
    window.addEventListener('click', onUserInteraction);
    window.addEventListener('keydown', onUserInteraction);

    return () => {
      if (mainInterval) clearInterval(mainInterval);
      if (worker) {
        worker.postMessage({ action: 'stop_check' });
        worker.postMessage({ action: 'stop_alarm_pulse' });
        worker.terminate();
      }
      workerRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointerdown', onUserInteraction);
      window.removeEventListener('touchstart', onUserInteraction);
      window.removeEventListener('click', onUserInteraction);
      window.removeEventListener('keydown', onUserInteraction);
    };
  }, [user, checkAlarms, prefs.selectedTone, prefs.volume]);

  return (
    <AlarmContext.Provider
      value={{
        prefs,
        updatePrefs,
        tones: TONES,
        activeAlarm,
        upcomingEvents,
        dismissAlarm,
        snoozeAlarm,
        completeAlarmAction,
        testAlarm,
        testAlarmWithDelay,
        testBackgroundPush,
        testCountdown,
        testSound: (toneId) => testAlarmSound(toneId || prefs.selectedTone, prefs.volume),
        hasNotificationPermission,
        requestNotificationPermission,
        isPushActive,
        isPushSupported: isPushSupported(),
        isIOS: isIOS(),
        isStandalone: isStandalone(),
        refreshAlarms: () => checkAlarms({ refresh: true }),
        unseenCount,
        markEventsSeen,
      }}

    >
      {children}
    </AlarmContext.Provider>
  );

}

export function useAlarm() {
  const context = useContext(AlarmContext);
  if (!context) {
    throw new Error('useAlarm debe usarse dentro de un AlarmProvider');
  }
  return context;
}

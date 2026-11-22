// Hilo de fondo para los chequeos de alarmas (archivo propio: la politica de seguridad solo admite workers del mismo origen).
let checkTimer = null;
let pulseTimer = null;

self.onmessage = function(e) {
  var data = e.data || {};
  if (data.action === 'start_check') {
    if (checkTimer) clearInterval(checkTimer);
    checkTimer = setInterval(function() {
      self.postMessage({ type: 'check_tick' });
    }, data.interval || 12000);
  } else if (data.action === 'stop_check') {
    if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
  } else if (data.action === 'start_alarm_pulse') {
    if (pulseTimer) clearInterval(pulseTimer);
    pulseTimer = setInterval(function() {
      self.postMessage({ type: 'alarm_pulse' });
    }, 2800);
  } else if (data.action === 'stop_alarm_pulse') {
    if (pulseTimer) { clearInterval(pulseTimer); pulseTimer = null; }
  }
};

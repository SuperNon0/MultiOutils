// Panneaux des touches Minuteur, État d'un site, Dernière couleur, Batterie… :
// liaison avec Stream Deck (réglages de la touche) et couleurs du logiciel.
window.moPanel = function (onSettings, onMessage) {
  let socket, context, action, settings = {};
  const api = {
    get settings() { return settings; },
    save(patch) {
      settings = { ...settings, ...patch };
      if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event: 'setSettings', context, payload: settings }));
    },
    /** Message au plugin (réponse reçue par onMessage). */
    toPlugin(payload) {
      if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event: 'sendToPlugin', action, context, payload }));
    }
  };
  window.connectElgatoStreamDeckSocket = (port, id, event, _info, actionInfo) => {
    context = id;
    try { const info = JSON.parse(actionInfo); action = info.action; settings = info.payload.settings || {}; } catch { settings = {}; }
    socket = new WebSocket('ws://127.0.0.1:' + port);
    socket.onopen = () => {
      socket.send(JSON.stringify({ event, uuid: id }));
      if (api.onOpen) api.onOpen();
    };
    socket.onmessage = (message) => {
      try {
        const data = JSON.parse(message.data);
        if (data.event === 'sendToPropertyInspector') { if (onMessage) onMessage(data.payload || {}); return; }
        if (data.event !== 'didReceiveSettings') return;
        settings = data.payload.settings || {};
        onSettings(settings);
      } catch { /* rien */ }
    };
    onSettings(settings);
    fetch('http://127.0.0.1:41320/theme', { signal: AbortSignal.timeout(2500) })
      .then((r) => r.json())
      .then((theme) => {
        if (theme.theme === 'dark' || theme.theme === 'light') document.documentElement.dataset.theme = theme.theme;
        const entry = theme.palette && theme.palette.find((item) => item.color === theme.accent);
        if (entry) document.documentElement.dataset.accent = entry.id;
      }).catch(() => {});
  };
  return api;
};

/* Panneau Stream Deck des touches Home Assistant : un aperçu de la touche et
   le bouton qui ouvre le menu complet (grande fenêtre de MultiOutils). */
(function () {
  const $ = (id) => document.getElementById(id);
  const TYPES = {
    'com.supernon0.multioutils.ha.light': 'Lumière', 'com.supernon0.multioutils.ha.switch': 'Interrupteur',
    'com.supernon0.multioutils.ha.cover': 'Volet', 'com.supernon0.multioutils.ha.climate': 'Thermostat',
    'com.supernon0.multioutils.ha.sensor': 'Capteur', 'com.supernon0.multioutils.ha.media': 'Lecteur',
    'com.supernon0.multioutils.ha.scene': 'Scène ou script', 'com.supernon0.multioutils.ha.camera': 'Caméra',
    'com.supernon0.multioutils.ha': 'Avancé'
  };
  const STATES = { on: 'Allumé', off: 'Éteint', open: 'Ouvert', closed: 'Fermé', opening: 'Ouverture…', closing: 'Fermeture…', unavailable: 'Indisponible', unknown: 'Inconnu', playing: 'Lecture', paused: 'Pause', idle: 'Inactif', locked: 'Verrouillé', unlocked: 'Déverrouillé', home: 'Présent', not_home: 'Absent', heat: 'Chauffe', cool: 'Refroidit' };
  let ws, context, action, settings = {}, status = null, entityState = null, timer;
  const button = $('open-editor');
  const ready = () => ws && ws.readyState === 1;
  const toPlugin = (payload) => { if (ready()) ws.send(JSON.stringify({ event: 'sendToPlugin', context, action, payload })); };

  function message(text, kind) {
    const p = $('open-error');
    p.textContent = text || '';
    p.className = 'l-msg' + (kind ? ' ' + kind : '');
    p.hidden = !text;
  }

  function renderKey() {
    const id = settings.entity || '';
    const attrs = (entityState && entityState.attributes) || {};
    const custom = settings.titleMode === 'custom' && settings.titleText;
    $('l-type').textContent = 'Home Assistant · ' + (TYPES[action] || 'Touche');
    $('l-nom').textContent = id ? (custom || attrs.friendly_name || id) : 'Aucune entité choisie';
    if (!id) $('l-etat').textContent = 'Ouvre le menu pour choisir quoi piloter.';
    else {
      const st = entityState ? (STATES[entityState.state] || entityState.state) + (attrs.unit_of_measurement ? ' ' + attrs.unit_of_measurement : '') : '';
      $('l-etat').textContent = id + (st ? ' · ' + st : '');
    }
    $('open-label').textContent = id ? 'Ouvrir le menu de la touche' : 'Choisir une entité';
    $('l-tester').hidden = !id;
    $('l-tester').disabled = !ready() || !id;
    const isLight = id.startsWith('light.');
    $('l-panneau').hidden = !isLight;
    $('l-panneau').disabled = !ready() || !isLight;
  }

  function renderStatus() {
    const s = status || {};
    let text, cls;
    if (!ready()) { cls = 'err'; text = 'Le plugin Stream Deck est déconnecté'; }
    else if (!status) { cls = ''; text = 'Connexion au plugin…'; }
    else if (s.mode === 'app') {
      cls = s.state === 'connected' ? 'ok' : s.state === 'auth_failed' ? 'err' : 'warn';
      text = s.state === 'connected' ? 'Connecté via MultiOutils' : s.state === 'auth_failed' ? 'Jeton refusé (Réglages › Home Assistant)' : 'MultiOutils se connecte à Home Assistant…';
    } else if (s.mode === 'direct') {
      cls = 'warn';
      text = 'MultiOutils est fermé : la touche marche, mais le menu a besoin de l’appli';
    } else {
      cls = 'err';
      text = s.app ? 'Home Assistant n’est pas réglé dans MultiOutils' : 'MultiOutils n’est pas lancé : ouvre-le pour modifier la touche';
    }
    $('conn').className = 'conn ' + cls;
    $('conn-t').textContent = text;
  }

  function refresh() {
    toPlugin({ cmd: 'status' });
    toPlugin({ cmd: 'preview' });
    if (settings.entity) toPlugin({ cmd: 'state', id: settings.entity });
  }

  button.onclick = () => {
    if (!ready()) return message('Le plugin Stream Deck ne répond pas.', 'err');
    button.disabled = true;
    message('Ouverture du menu…');
    toPlugin({ cmd: 'editor' });
    // filet de sécurité : le bouton ne reste jamais grisé
    setTimeout(() => { if (button.disabled && ready()) { button.disabled = false; message(''); } }, 16000);
  };
  $('l-tester').onclick = () => { toPlugin({ cmd: 'test' }); message('Envoi à Home Assistant…'); };
  $('l-panneau').onclick = () => { toPlugin({ cmd: 'openPanel' }); message('Panneau ouvert sur le Stream Deck.', 'ok'); };

  function onPlugin(m) {
    if (!m || typeof m !== 'object') return;
    if (m.cmd === 'editor') {
      button.disabled = false;
      if (m.error) message(m.error, 'err');
      else message('Menu ouvert dans MultiOutils.', 'ok');
    } else if (m.cmd === 'status') { status = m.status || null; renderStatus(); }
    else if (m.cmd === 'preview') {
      if (m.image) { $('l-apercu').src = m.image; $('l-apercu').hidden = false; $('l-vide').hidden = true; }
    } else if (m.cmd === 'state') {
      if (m.id === settings.entity) { entityState = m.state; renderKey(); }
    } else if (m.cmd === 'test') message(m.error || 'Envoyé à Home Assistant.', m.error ? 'err' : 'ok');
    else if (m.cmd === 'openPanel' && m.error) message(m.error, 'err');
  }

  window.connectElgatoStreamDeckSocket = function (port, uuid, registerEvent, _info, actionInfo) {
    context = uuid;
    try {
      const info = JSON.parse(actionInfo);
      action = info.action;
      settings = (info.payload && info.payload.settings) || {};
    } catch { return message('Touche introuvable.', 'err'); }
    renderKey();
    ws = new WebSocket('ws://127.0.0.1:' + port);
    ws.onopen = () => {
      ws.send(JSON.stringify({ event: registerEvent, uuid }));
      button.disabled = false;
      renderKey(); renderStatus(); refresh();
      clearInterval(timer);
      timer = setInterval(refresh, 2000);
    };
    ws.onmessage = ({ data }) => {
      let msg; try { msg = JSON.parse(data); } catch { return; }
      if (msg.event === 'sendToPropertyInspector') onPlugin(msg.payload);
      else if (msg.event === 'didReceiveSettings') {
        const before = settings.entity;
        settings = (msg.payload && msg.payload.settings) || {};
        if (before !== settings.entity) entityState = null;
        renderKey(); refresh();
      }
    };
    ws.onerror = () => message('Impossible de joindre le plugin Stream Deck.', 'err');
    ws.onclose = () => { clearInterval(timer); button.disabled = true; renderKey(); renderStatus(); };
  };
})();

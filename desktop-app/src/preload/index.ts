import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { Capture, CaptureType } from '@multioutils/shared';
import type { PreloadApi, Unsubscribe } from '../common/api';
import type {
  AppSettings,
  CaptureTakeOptions,
  LibraryAction,
  LibraryQuery,
  NavigateMsg,
  RegionRect
} from '../common/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void =>
    cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const api: PreloadApi = {
  audio: {
    wait: (since) => ipcRenderer.invoke('audio:wait', since),
    levels: () => ipcRenderer.invoke('audio:levels'),
    execute: (command) => ipcRenderer.invoke('audio:execute', command),
    importClips: (bank) => ipcRenderer.invoke('audio:import', bank),
    searchWeb: (query, ai, page) => ipcRenderer.invoke('audio:web-search', query, ai, page),
    resolveWeb: (link) => ipcRenderer.invoke('audio:web-resolve', link),
    addWeb: (bank, sound) => ipcRenderer.invoke('audio:web-add', bank, sound),
    video: {
      fromLink: (link) => ipcRenderer.invoke('audio:video-link', link),
      fromFile: () => ipcRenderer.invoke('audio:video-file'),
      add: (bank, cut) => ipcRenderer.invoke('audio:video-add', bank, cut),
      saveMp3: (cut) => ipcRenderer.invoke('audio:video-mp3', cut),
      saveMp4: (id) => ipcRenderer.invoke('audio:video-mp4', id),
      forget: (id) => ipcRenderer.invoke('audio:video-forget', id),
      onProgress: (cb) => subscribe('audio:video-progress', cb)
    },
    player: {
      onMessage: (cb) => subscribe('audio:engine', cb),
      ready: () => ipcRenderer.send('audio:player-ready'),
      finished: (request, failed) => ipcRenderer.send('audio:player-finished', request, failed),
      callStatus: (ok) => ipcRenderer.send('audio:call-status', ok)
    }
  },
  haKeyEditor: {
    init: () => ipcRenderer.invoke('ha-key-editor:init'),
    send: (message) => ipcRenderer.send('ha-key-editor:send', message),
    onMessage: (cb) => subscribe('ha-key-editor:message', cb)
  },
  haPicker: {
    data: () => ipcRenderer.invoke('ha-picker:data'),
    choose: (id) => ipcRenderer.send('ha-picker:choose', id),
    onRefresh: (cb) => subscribe('ha-picker:refresh', cb)
  },
  icons: {
    state: () => ipcRenderer.invoke('icons:state'),
    saveDesigns: (list) => ipcRenderer.invoke('icons:saveDesigns', list),
    removeDesigns: (ids) => ipcRenderer.invoke('icons:removeDesigns', ids),
    saveFolder: (f) => ipcRenderer.invoke('icons:saveFolder', f),
    removeFolder: (id) => ipcRenderer.invoke('icons:removeFolder', id),
    saveTheme: (t) => ipcRenderer.invoke('icons:saveTheme', t),
    removeTheme: (id) => ipcRenderer.invoke('icons:removeTheme', id),
    saveStyle: (s) => ipcRenderer.invoke('icons:saveStyle', s),
    removeStyle: (id) => ipcRenderer.invoke('icons:removeStyle', id),
    pushRecent: (key) => ipcRenderer.invoke('icons:pushRecent', key),
    catalog: (lib, pack) => ipcRenderer.invoke('icons:catalog', lib, pack),
    packs: () => ipcRenderer.invoke('icons:packs'),
    arts: (refs) => ipcRenderer.invoke('icons:arts', refs),
    exportFiles: (files) => ipcRenderer.invoke('icons:exportFiles', files),
    copyImage: (dataUrl) => ipcRenderer.invoke('icons:copyImage', dataUrl),
    startDrag: (files) => ipcRenderer.send('icons:startDrag', files),
    deckPack: () => ipcRenderer.invoke('icons:deckPack'),
    installDeckPack: (items, preview, signature) => ipcRenderer.invoke('icons:installDeckPack', items, preview, signature),
    hubPret: () => ipcRenderer.invoke('icons:hubPret'),
    envoyerHub: (items) => ipcRenderer.invoke('icons:envoyerHub', items),
    onChanged: (cb) => subscribe('icons:changed', cb)
  },
  backup: {
    create: () => ipcRenderer.invoke('backup:create'),
    restore: () => ipcRenderer.invoke('backup:restore'),
    status: () => ipcRenderer.invoke('backup:status')
  },
  desktop: {
    getState: () => ipcRenderer.invoke('desktop:getState'),
    notes: {
      list: () => ipcRenderer.invoke('desktop:notes:list'),
      save: (note) => ipcRenderer.invoke('desktop:notes:save', note),
      remove: (id) => ipcRenderer.invoke('desktop:notes:remove', id),
      onChanged: (cb) => subscribe('desktop:notes:changed', cb)
    },
    setSettings: (patch) => ipcRenderer.invoke('desktop:setSettings', patch),
    createZone: (kind) => ipcRenderer.invoke('desktop:createZone', kind),
    aiPlan: () => ipcRenderer.invoke('desktop:aiPlan'),
    aiApply: (plan) => ipcRenderer.invoke('desktop:aiApply', plan),
    draw: () => ipcRenderer.invoke('desktop:draw'),
    starter: () => ipcRenderer.invoke('desktop:starter'),
    updateZone: (id, patch) => ipcRenderer.invoke('desktop:updateZone', id, patch),
    deleteZone: (id) => ipcRenderer.invoke('desktop:deleteZone', id),
    restoreZone: (zone) => ipcRenderer.invoke('desktop:restoreZone', zone),
    icon: (p, size) => ipcRenderer.invoke('desktop:icon', p, size),
    onState: (cb) => subscribe('desktop:state', cb),
    onZoneDeleted: (cb) => subscribe('desktop:zoneDeleted', cb),
    peek: () => ipcRenderer.invoke('desktop:peek'),
    peekStop: () => ipcRenderer.send('desktop:peek:stop'),
    toggleHide: () => ipcRenderer.invoke('desktop:toggleHide'),
    showDesktop: () => ipcRenderer.invoke('desktop:showDesktop'),
    shortcutStatus: () => ipcRenderer.invoke('desktop:shortcutStatus'),
    pickFolder: () => ipcRenderer.invoke('desktop:pickFolder'),
    dropToZone: (zoneId, paths, copy) => ipcRenderer.invoke('desktop:dropToZone', zoneId, paths, copy),
    page: {
      switch: (id) => ipcRenderer.invoke('desktop:page:switch', id),
      add: (name) => ipcRenderer.invoke('desktop:page:add', name),
      rename: (id, name) => ipcRenderer.invoke('desktop:page:rename', id, name),
      move: (id, dir) => ipcRenderer.invoke('desktop:page:move', id, dir),
      delete: (id) => ipcRenderer.invoke('desktop:page:delete', id)
    },
    pickColor: (zoneId, field) => ipcRenderer.invoke('desktop:pickColor', zoneId, field),
    saveStyle: (name, style) => ipcRenderer.invoke('desktop:style:save', name, style),
    layout: {
      swapScreens: () => ipcRenderer.invoke('desktop:layout:swapScreens'),
      list: () => ipcRenderer.invoke('desktop:layout:list'),
      save: (name) => ipcRenderer.invoke('desktop:layout:save', name),
      rename: (id, name) => ipcRenderer.invoke('desktop:layout:rename', id, name),
      delete: (id) => ipcRenderer.invoke('desktop:layout:delete', id),
      restore: (id) => ipcRenderer.invoke('desktop:layout:restore', id),
      undo: () => ipcRenderer.invoke('desktop:layout:undo'),
      exportFile: (withRules) => ipcRenderer.invoke('desktop:layout:export', withRules),
      importFile: () => ipcRenderer.invoke('desktop:layout:import')
    },
    rules: {
      get: () => ipcRenderer.invoke('desktop:rules:get'),
      set: (rules) => ipcRenderer.invoke('desktop:rules:set', rules),
      preview: (rule) => ipcRenderer.invoke('desktop:rules:preview', rule),
      apply: (id) => ipcRenderer.invoke('desktop:rules:apply', id),
      applyAll: () => ipcRenderer.invoke('desktop:rules:applyAll'),
      undo: (id) => ipcRenderer.invoke('desktop:rules:undo', id),
      clearLog: () => ipcRenderer.invoke('desktop:rules:clearLog'),
      onChange: (cb) => subscribe('desktop:rules', cb)
    },
    zone: {
      hello: () => ipcRenderer.invoke('desktop:zone:hello'),
      onUpdate: (cb) => subscribe('desktop:zone', cb),
      onEdit: (cb) => subscribe('desktop:zone:edit', cb),
      onFade: (cb) => subscribe('desktop:zone:fade', cb),
      onMergeHint: (cb) => subscribe('desktop:zone:mergeHint', cb),
      expand: (on) => ipcRenderer.send('desktop:zone:expand', on),
      roll: () => ipcRenderer.send('desktop:zone:roll'),
      activity: () => ipcRenderer.send('desktop:zone:activity'),
      tab: (id) => ipcRenderer.send('desktop:zone:tab', id),
      tabMenu: (id) => ipcRenderer.send('desktop:zone:tabMenu', id),
      bounds: (rect, final, mode) => ipcRenderer.send('desktop:zone:bounds', rect, final, mode),
      open: (p) => ipcRenderer.invoke('desktop:zone:open', p),
      up: () => ipcRenderer.invoke('desktop:zone:up'),
      home: () => ipcRenderer.invoke('desktop:zone:home'),
      drop: (paths, copy, before, tabId) => ipcRenderer.invoke('desktop:zone:drop', paths, copy, before, tabId),
      rename: (title, tabId) => ipcRenderer.invoke('desktop:zone:rename', title, tabId),
      renameItem: (p, name) => ipcRenderer.invoke('desktop:zone:renameItem', p, name),
      startDrag: (paths) => ipcRenderer.send('desktop:zone:startDrag', paths),
      menu: (target) => ipcRenderer.send('desktop:zone:menu', target),
      note: (id, text) => ipcRenderer.send('desktop:zone:note', id, text)
    },
    drawDone: (payload) => ipcRenderer.send('desktop:draw:done', payload),
    drawCancel: () => ipcRenderer.send('desktop:draw:cancel')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:set', patch),
    chooseFolder: () => ipcRenderer.invoke('settings:chooseFolder'),
    onChanged: (cb) => subscribe<AppSettings>('settings:changed', cb)
  },
  notifications: {
    test: () => ipcRenderer.invoke('notif:test')
  },
  capture: {
    take: (type: CaptureType, opts?: CaptureTakeOptions) =>
      ipcRenderer.invoke('capture:take', type, opts),
    onDone: (cb) => subscribe<Capture>('capture:done', cb)
  },
  library: {
    list: (query: LibraryQuery) => ipcRenderer.invoke('library:list', query),
    update: (action: LibraryAction) => ipcRenderer.invoke('library:update', action),
    onChanged: (cb) => subscribe<void>('library:changed', cb),
    startDrag: (ids: string[]) => ipcRenderer.send('library:startDrag', ids),
    dropPaths: (paths: string[]) => ipcRenderer.invoke('library:dropPaths', paths)
  },
  folders: {
    list: () => ipcRenderer.invoke('folders:list'),
    create: (name, parentId, color) =>
      ipcRenderer.invoke('folders:create', name, parentId, color),
    update: (id, patch) => ipcRenderer.invoke('folders:update', id, patch),
    remove: (id) => ipcRenderer.invoke('folders:delete', id)
  },
  tags: {
    list: () => ipcRenderer.invoke('tags:list'),
    create: (name, color) => ipcRenderer.invoke('tags:create', name, color),
    update: (id, patch) => ipcRenderer.invoke('tags:update', id, patch),
    remove: (id) => ipcRenderer.invoke('tags:delete', id)
  },
  files: {
    pathsFor: (files: File[]) => files.map((file) => webUtils.getPathForFile(file))
  },
  shortcuts: {
    set: (id: string, accelerator: string) =>
      ipcRenderer.invoke('shortcuts:set', id, accelerator),
    status: () => ipcRenderer.invoke('shortcuts:status')
  },
  system: {
    displays: () => ipcRenderer.invoke('system:displays'),
    version: () => ipcRenderer.invoke('app:version'),
    copyText: (text: string) => ipcRenderer.invoke('system:copyText', text)
  },
  colorpicker: {
    start: () => ipcRenderer.invoke('colorpicker:start'),
    cancel: () => ipcRenderer.send('colorpicker:cancel'),
    shot: (displayId: string) => ipcRenderer.invoke('colorpicker:shot', displayId),
    pick: (payload) => ipcRenderer.send('colorpicker:pick', payload),
    keep: (payload) => ipcRenderer.send('colorpicker:keep', payload),
    unkeep: () => ipcRenderer.send('colorpicker:unkeep'),
    hover: () => ipcRenderer.send('colorpicker:hover'),
    onKept: (cb) => {
      const listener = (_e: unknown, hexes: string[]): void => cb(hexes);
      ipcRenderer.on('colorpicker:kept', listener);
      return () => ipcRenderer.removeListener('colorpicker:kept', listener);
    },
    history: () => ipcRenderer.invoke('colorpicker:history'),
    clearHistory: () => ipcRenderer.invoke('colorpicker:clearHistory'),
    library: () => ipcRenderer.invoke('colorpicker:library'),
    saveColor: (c) => ipcRenderer.invoke('colorpicker:saveColor', c),
    removeColor: (id) => ipcRenderer.invoke('colorpicker:removeColor', id),
    saveFolder: (f) => ipcRenderer.invoke('colorpicker:saveFolder', f),
    removeFolder: (id) => ipcRenderer.invoke('colorpicker:removeFolder', id),
    savePalette: (name, hexes) => ipcRenderer.invoke('colorpicker:savePalette', name, hexes),
    captureImage: (id) => ipcRenderer.invoke('colorpicker:captureImage', id),
    getFormat: () => ipcRenderer.invoke('colorpicker:getFormat'),
    setFormat: (format) => ipcRenderer.invoke('colorpicker:setFormat', format),
    onHistoryChanged: (cb) => subscribe('colorpicker:historyChanged', cb)
  },
  ocr: {
    extract: (captureId, lang) => ipcRenderer.invoke('ocr:extract', captureId, lang)
  },
  ai: {
    requests: (provider) => ipcRenderer.invoke('ai:requests', provider),
    clearRequests: () => ipcRenderer.invoke('ai:clearRequests'),
    onRequestsChanged: (cb) => {
      const listener = (): void => cb();
      ipcRenderer.on('ai:requestsChanged', listener);
      return () => ipcRenderer.removeListener('ai:requestsChanged', listener);
    },
    getConfig: () => ipcRenderer.invoke('ai:getConfig'),
    setKey: (provider, key) => ipcRenderer.invoke('ai:setKey', provider, key),
    testKey: (provider) => ipcRenderer.invoke('ai:testKey', provider),
    listModels: (provider) => ipcRenderer.invoke('ai:listModels', provider),
    getSaved: (captureId) => ipcRenderer.invoke('ai:getSaved', captureId),
    saveEdit: (captureId, original, translated) =>
      ipcRenderer.invoke('ai:saveEdit', captureId, original, translated),
    translate: (captureId, targetLang) => ipcRenderer.invoke('ai:translate', captureId, targetLang),
    getUsage: (provider) => ipcRenderer.invoke('ai:getUsage', provider),
    resetUsage: (provider) => ipcRenderer.invoke('ai:resetUsage', provider)
  },
  fonds: {
    get: () => ipcRenderer.invoke('fonds:get'),
    set: (reglages) => ipcRenderer.invoke('fonds:set', reglages),
    couleursWindows: () => ipcRenderer.invoke('fonds:couleursWindows'),
    couleursImage: () => ipcRenderer.invoke('fonds:couleursImage'),
    onEtat: (cb) => subscribe('fonds:etat', cb),
    onReglages: (cb) => subscribe('fonds:reglages', cb),
    pret: (ecranId) => ipcRenderer.send('fonds:pret', ecranId),
    onRendu: (cb) => subscribe('fonds:rendu', cb)
  },
  autoclicker: {
    getStore: () => ipcRenderer.invoke('autoclick:getStore'),
    getState: () => ipcRenderer.invoke('autoclick:getState'),
    createProfile: () => ipcRenderer.invoke('autoclick:createProfile'),
    updateProfile: (id, patch) => ipcRenderer.invoke('autoclick:updateProfile', id, patch),
    duplicateProfile: (id) => ipcRenderer.invoke('autoclick:duplicateProfile', id),
    deleteProfile: (id) => ipcRenderer.invoke('autoclick:deleteProfile', id),
    setSelected: (id) => ipcRenderer.invoke('autoclick:setSelected', id),
    setShortcut: (shortcut) => ipcRenderer.invoke('autoclick:setShortcut', shortcut),
    cursorPos: () => ipcRenderer.invoke('autoclick:cursorPos'),
    start: (id) => ipcRenderer.invoke('autoclick:start', id),
    stop: () => ipcRenderer.invoke('autoclick:stop'),
    toggle: (id) => ipcRenderer.invoke('autoclick:toggle', id),
    record: (id) => ipcRenderer.invoke('autoclick:record', id),
    stopRecord: () => ipcRenderer.invoke('autoclick:stopRecord'),
    onState: (cb) => subscribe('autoclick:state', cb),
    onStore: (cb) => subscribe('autoclick:store', cb)
  },
  clips: {
    list: (opts) => ipcRenderer.invoke('clips:list', opts),
    thumb: (id: string) => ipcRenderer.invoke('clips:thumb', id),
    text: (id: string) => ipcRenderer.invoke('clips:text', id),
    searchLong: (query: string) => ipcRenderer.invoke('clips:searchLong', query),
    copy: (id: string) => ipcRenderer.invoke('clips:copy', id),
    pin: (id: string, pinned: boolean) => ipcRenderer.invoke('clips:pin', id, pinned),
    organize: (id, patch) => ipcRenderer.invoke('clips:organize', id, patch),
    folders: {
      list: () => ipcRenderer.invoke('clips:folders:list'),
      create: (name, parentId, color) =>
        ipcRenderer.invoke('clips:folders:create', name, parentId, color),
      update: (id, patch) => ipcRenderer.invoke('clips:folders:update', id, patch),
      remove: (id) => ipcRenderer.invoke('clips:folders:delete', id)
    },
    tags: {
      list: () => ipcRenderer.invoke('clips:tags:list'),
      create: (name, color) => ipcRenderer.invoke('clips:tags:create', name, color),
      update: (id, patch) => ipcRenderer.invoke('clips:tags:update', id, patch),
      remove: (id) => ipcRenderer.invoke('clips:tags:delete', id)
    },
    remove: (id: string) => ipcRenderer.invoke('clips:delete', id),
    clearUnpinned: () => ipcRenderer.invoke('clips:clearUnpinned'),
    send: (id: string) => ipcRenderer.invoke('clips:send', id),
    syncNow: () => ipcRenderer.invoke('clips:syncNow'),
    importFiles: () => ipcRenderer.invoke('clips:importFiles'),
    addPaths: (paths: string[]) => ipcRenderer.invoke('clips:addPaths', paths),
    open: (id: string) => ipcRenderer.invoke('clips:open', id),
    reveal: (id: string) => ipcRenderer.invoke('clips:reveal', id),
    getSettings: () => ipcRenderer.invoke('clips:getSettings'),
    setSettings: (patch) => ipcRenderer.invoke('clips:setSettings', patch),
    onChanged: (cb) => subscribe<void>('clips:changed', cb)
  },
  host: {
    onNavigate: (cb) => subscribe<NavigateMsg>('host:navigate', cb)
  },
  overlay: {
    painted: () => ipcRenderer.send('overlay:painted')
  },
  region: {
    shot: (displayId: string) => ipcRenderer.invoke('region:shot', displayId),
    select: (displayId: string, rect: RegionRect) =>
      ipcRenderer.send('region:select', displayId, rect),
    cancel: () => ipcRenderer.send('region:cancel')
  },
  picker: {
    list: () => ipcRenderer.invoke('picker:list'),
    pick: (sourceId: string) => ipcRenderer.send('picker:pick', sourceId),
    cancel: () => ipcRenderer.send('picker:cancel')
  },
  quickbar: {
    action: (captureId, action) =>
      ipcRenderer.invoke('quickbar:action', captureId, action),
    hover: (hovering: boolean) => ipcRenderer.send('quickbar:hover', hovering)
  },
  pin: {
    image: () => ipcRenderer.invoke('pin:image'),
    move: (dx, dy) => ipcRenderer.send('pin:move', dx, dy),
    zoom: (steps, fx, fy) => ipcRenderer.send('pin:zoom', steps, fx, fy),
    opacity: (steps) => ipcRenderer.send('pin:opacity', steps),
    menu: () => ipcRenderer.send('pin:menu'),
    close: () => ipcRenderer.send('pin:close'),
    liveState: () => ipcRenderer.invoke('pin:liveState'),
    onLiveState: (cb) => subscribe('pin:liveState', cb),
    park: () => ipcRenderer.send('pin:park')
  },
  record: {
    config: () => ipcRenderer.invoke('record:config'),
    started: (missing) => ipcRenderer.send('record:started', missing),
    options: (options) => ipcRenderer.send('record:options', options),
    begin: () => ipcRenderer.send('record:begin'),
    onClick: (cb) => subscribe('record:click', cb),
    chunk: (data) => ipcRenderer.send('record:chunk', data),
    done: (ext) => ipcRenderer.send('record:done', ext),
    failed: (message) => ipcRenderer.send('record:failed', message),
    state: () => ipcRenderer.invoke('record:state'),
    onState: (cb) => subscribe('record:state', cb),
    stop: () => ipcRenderer.send('record:stop'),
    cancel: () => ipcRenderer.send('record:cancel'),
    onStop: (cb) => subscribe<void>('record:stop', () => cb())
  },
  scroll: {
    state: () => ipcRenderer.invoke('scroll:state'),
    onState: (cb) => subscribe('scroll:state', cb),
    stop: () => ipcRenderer.send('scroll:stop')
  },
  montage: {
    list: () => ipcRenderer.invoke('montage:list'),
    open: (name) => ipcRenderer.invoke('montage:open', name),
    export: (request) => ipcRenderer.invoke('montage:export', request),
    close: () => ipcRenderer.send('montage:close'),
    act: (name, action) => ipcRenderer.invoke('montage:act', name, action),
    onProgress: (cb) => subscribe('montage:progress', cb)
  },
  remote: {
    getConfig: () => ipcRenderer.invoke('remote:getConfig'),
    setConfig: (url: string, token?: string) =>
      ipcRenderer.invoke('remote:setConfig', url, token),
    test: () => ipcRenderer.invoke('remote:test'),
    onConfigChanged: (cb) => subscribe('remote:configChanged', cb)
  },
  sites: {
    etat: () => ipcRenderer.invoke('sites:etat'),
    onEtat: (cb) => subscribe('sites:etat', cb),
    ouvrir: (id, chemin) => ipcRenderer.send('sites:ouvrir', id, chemin),
    ouvrirFenetre: (id) => ipcRenderer.send('sites:ouvrir-fenetre', id),
    quitter: () => ipcRenderer.send('sites:quitter'),
    zone: (id, rect) => ipcRenderer.send('sites:zone', id, rect),
    ouvrirACote: (id, chemin) => ipcRenderer.send('sites:ouvrir-a-cote', id, chemin),
    fermerCote: (id) => ipcRenderer.send('sites:fermer-cote', id),
    echanger: () => ipcRenderer.send('sites:echanger'),
    onTransition: (cb) => subscribe('sites:transition', cb),
    couvrir: (oui) => ipcRenderer.invoke('sites:couvrir', oui),
    recharger: (id) => ipcRenderer.send('sites:recharger', id),
    precharger: (id, chemin) => ipcRenderer.send('sites:precharger', id, chemin),
    retour: () => ipcRenderer.send('sites:retour'),
    chercher: (texte) => ipcRenderer.send('sites:chercher', texte),
    rafraichir: () => ipcRenderer.invoke('sites:rafraichir'),
    deconnecter: () => ipcRenderer.invoke('sites:deconnecter'),
    onTouche: (cb) => subscribe('sites:touche', cb)
  },
  panel: {
    etat: () => ipcRenderer.invoke('panel:etat'),
    onChange: (cb) => subscribe('panel:change', cb),
    erreur: (e) => ipcRenderer.send('panel:erreur', e)
  },
  awake: {
    get: () => ipcRenderer.invoke('awake:get'),
    set: (mode) => ipcRenderer.invoke('awake:set', mode),
    onChanged: (cb) => subscribe('awake:changed', cb)
  },
  batteries: {
    get: () => ipcRenderer.invoke('batteries:get'),
    refresh: () => ipcRenderer.invoke('batteries:refresh'),
    onChanged: (cb) => subscribe('batteries:changed', cb)
  },
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    status: () => ipcRenderer.invoke('update:status'),
    onStatus: (cb) => subscribe('update:status', cb)
  },
  streamdeck: {
    info: () => ipcRenderer.invoke('streamdeck:info'),
    install: () => ipcRenderer.invoke('streamdeck:install')
  },
  editor: {
    save: (payload) => ipcRenderer.invoke('editor:save', payload),
    exportAs: (payload) => ipcRenderer.invoke('editor:export', payload),
    copy: (dataUrl: string) => ipcRenderer.invoke('editor:copy', dataUrl)
  },
  launcher: {
    getState: () => ipcRenderer.invoke('launcher:getState'),
    query: (text, queryId) => ipcRenderer.invoke('launcher:query', text, queryId),
    execute: (resultId, mode, query) => ipcRenderer.invoke('launcher:execute', resultId, mode, query),
    actions: (resultId) => ipcRenderer.invoke('launcher:actions', resultId),
    runAction: (resultId, actionId, query) =>
      ipcRenderer.invoke('launcher:runAction', resultId, actionId, query),
    icon: (path) => ipcRenderer.invoke('launcher:icon', path),
    hide: () => ipcRenderer.send('launcher:hide'),
    resize: (height) => ipcRenderer.send('launcher:resize', height),
    open: () => ipcRenderer.invoke('launcher:open'),
    getSettings: () => ipcRenderer.invoke('launcher:getSettings'),
    setSettings: (patch) => ipcRenderer.invoke('launcher:setSettings', patch),
    resetSettings: () => ipcRenderer.invoke('launcher:resetSettings'),
    reindex: () => ipcRenderer.invoke('launcher:reindex'),
    clearHistory: () => ipcRenderer.invoke('launcher:clearHistory'),
    clearUsage: () => ipcRenderer.invoke('launcher:clearUsage'),
    haStatus: () => ipcRenderer.invoke('launcher:haStatus'),
    haSetToken: (token) => ipcRenderer.invoke('launcher:haSetToken', token),
    haTest: () => ipcRenderer.invoke('launcher:haTest'),
    spotifyStatus: () => ipcRenderer.invoke('launcher:spotifyStatus'),
    spotifyConnect: () => ipcRenderer.invoke('launcher:spotifyConnect'),
    spotifyDisconnect: () => ipcRenderer.invoke('launcher:spotifyDisconnect'),
    onResults: (cb) => subscribe('launcher:results', cb),
    onShown: (cb) => subscribe<void>('launcher:shown', cb),
    onHidden: (cb) => subscribe<void>('launcher:hidden', cb),
    onState: (cb) => subscribe('launcher:state', cb)
  },
  ha: {
    control: (entityId, action, value) => ipcRenderer.invoke('ha:control', entityId, action, value),
    entities: (ids) => ipcRenderer.invoke('ha:entities', ids),
    toggle: (entityId) => ipcRenderer.invoke('ha:toggle', entityId),
    series: (entityId, hours) => ipcRenderer.invoke('ha:series', entityId, hours),
    status: () => ipcRenderer.invoke('ha:status'),
    onStatus: (cb) => subscribe('ha:status', cb),
    forget: () => ipcRenderer.invoke('ha:forget'),
    reconnect: () => ipcRenderer.invoke('ha:reconnect'),
    history: () => ipcRenderer.invoke('ha:history'),
    onHistory: (cb) => subscribe('ha:history', cb),
    clearHistory: () => ipcRenderer.invoke('ha:clearHistory'),
    testToast: () => ipcRenderer.invoke('ha:testToast'),
    openDashboard: (path) => ipcRenderer.invoke('ha:openDashboard', path),
    sounds: () => ipcRenderer.invoke('ha:sounds'),
    openSoundsFolder: () => ipcRenderer.invoke('ha:openSoundsFolder'),
    soundPreview: (name) => ipcRenderer.invoke('ha:soundPreview', name),
    toasts: () => ipcRenderer.invoke('ha:toasts'),
    onToasts: (cb) => subscribe('ha:toasts', cb),
    toastResize: (height) => ipcRenderer.send('ha:toastResize', height),
    toastDismiss: (id) => ipcRenderer.send('ha:toastDismiss', id),
    toastOpen: (id) => ipcRenderer.send('ha:toastOpen', id),
    toastAction: (id, action) => ipcRenderer.send('ha:toastAction', id, action),
    dash: {
      reload: () => ipcRenderer.send('ha:dash:reload'),
      back: () => ipcRenderer.send('ha:dash:back'),
      home: () => ipcRenderer.send('ha:dash:home'),
      external: () => ipcRenderer.send('ha:dash:external'),
      hide: () => ipcRenderer.send('ha:dash:hide'),
      pin: () => ipcRenderer.invoke('ha:dash:pin'),
      onTitle: (cb) => subscribe('ha:dash:title', cb),
      onError: (cb) => subscribe('ha:dash:error', cb)
    }
  }
};

contextBridge.exposeInMainWorld('api', api);

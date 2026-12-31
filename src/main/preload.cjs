const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (handler) => ipcRenderer.on(channel, (_event, data) => handler(data));

contextBridge.exposeInMainWorld('annotator', {
  isMac: process.platform === 'darwin',
  ready: () => ipcRenderer.send('ready'),
  action: (id) => ipcRenderer.send('action', id),
  onState: on('state'),
  onCommand: on('command'),
  drew: () => ipcRenderer.send('drew'),
  inked: (inked) => ipcRenderer.send('inked', inked),
  screenStrip: (y) => ipcRenderer.invoke('screen:strip', y),
  toolbarSize: (width, height) => ipcRenderer.send('toolbar:size', { width, height }),
  tip: {
    show: (tip) => ipcRenderer.send('tip', tip),
    onShow: on('tip'),
    size: (width, height) => ipcRenderer.send('tip:size', { width, height }),
  },
  updateSettings: (patch) => ipcRenderer.send('settings:update', patch),
  assignShortcut: (id, scope, combo) => ipcRenderer.invoke('shortcut:assign', { id, scope, combo }),
  resetShortcuts: () => ipcRenderer.send('shortcut:reset'),
  rememberPen: (last) => ipcRenderer.send('pen', last),
  chooseFolder: () => ipcRenderer.send('settings:folder'),
  openLink: (name) => ipcRenderer.send('settings:link', name),

  picker: {
    image: () => ipcRenderer.invoke('picker:image'),
    shown: () => ipcRenderer.send('picker:shown'),
    area: (box) => ipcRenderer.send('picker:area', box),
    windows: () => ipcRenderer.invoke('picker:windows'),
    pointWindows: () => ipcRenderer.invoke('picker:point-windows'),
    window: (png) => ipcRenderer.send('picker:window', png),
    hdrWindow: (id) => ipcRenderer.invoke('picker:hdr-window', id),
    present: (id) => ipcRenderer.send('picker:present', id),
    cancel: () => ipcRenderer.send('picker:cancel'),
  },

  shot: {
    get: () => ipcRenderer.invoke('shot:get'),
    copy: (png) => ipcRenderer.invoke('shot:copy', png),
    hold: (drawings) => ipcRenderer.invoke('shot:hold', drawings),
    held: () => ipcRenderer.invoke('shot:held'),
    save: (png, as) => ipcRenderer.invoke('shot:save', { png, as }),
    showFile: () => ipcRenderer.send('shot:show-file'),
    dirty: (dirty) => ipcRenderer.send('shot:dirty', dirty),
    close: (dirty) => ipcRenderer.send('shot:close', dirty),
    onClosing: on('shot:closing'),
    onSaveAndClose: on('shot:save-and-close'),
  },

  emoji: {
    ready: () => ipcRenderer.send('emoji:ready'),
    onOpen: on('emoji:open'),
    choose: (emoji) => ipcRenderer.send('emoji:choose', emoji),
    close: () => ipcRenderer.send('emoji:close'),
  },

  // the library of shapes
  shapes: {
    ready: () => ipcRenderer.send('shapes:ready'),
    onOpen: on('shapes:open'),
    choose: (shape) => ipcRenderer.send('shapes:choose', shape),
    close: () => ipcRenderer.send('shapes:close'),
    drag: (drag) => ipcRenderer.send('shapes:drag', drag),
    onDrag: on('shapes:drag'), // for the drawing layer
  },

  // pictures on the screen and on the boards
  picture: {
    onStart: on('picture:start'),
    onAdd: on('picture:add'),
    choose: () => ipcRenderer.send('picture:choose'),
    use: (use) => ipcRenderer.send('picture:use', use),
    problem: (message) => ipcRenderer.send('picture:problem', message),
  },

  // recording an area, as a GIF or as a video
  gif: {
    // the bar shown while recording
    job: () => ipcRenderer.invoke('gif:job'),
    picture: () => ipcRenderer.invoke('gif:picture'),
    stop: () => ipcRenderer.send('gif:stop'),
    discard: () => ipcRenderer.send('gif:discard'),
    onStop: on('gif:stop'),
    write: (part) => ipcRenderer.send('gif:write', part), // of a video, while it is made
    done: (gif) => ipcRenderer.send('gif:done', gif),
    failed: (message) => ipcRenderer.send('gif:failed', message),
    // the finished recording
    get: () => ipcRenderer.invoke('gif:get'),
    copy: () => ipcRenderer.invoke('gif:copy'),
    saveAs: () => ipcRenderer.invoke('gif:save-as'),
    remove: () => ipcRenderer.invoke('gif:delete'),
    showFile: () => ipcRenderer.send('gif:show-file'),
    drag: () => ipcRenderer.send('gif:drag'),
    close: () => ipcRenderer.send('gif:close'),
  },

  present: {
    source: () => ipcRenderer.invoke('present:source'),
    picture: () => ipcRenderer.invoke('present:picture'),
    onRestart: on('present:restart'),
    playing: () => ipcRenderer.send('present:playing'),
    failed: (message) => ipcRenderer.send('present:failed', message),
    ink: (message) => ipcRenderer.send('present:ink', message),
    onFrame: on('present:frame'),
    onInk: on('present:ink'),
    onOutline: on('present:outline'),
    onFps: on('present:fps'),
  },

  pets: {
    // the stage
    ready: () => ipcRenderer.send('pets:ready'),
    onPlace: on('pets:place'),
    onCursor: on('pets:cursor'),
    onDo: on('pets:do'),
    mouse: (wanted) => ipcRenderer.send('pets:mouse', wanted),
    care: (info) => ipcRenderer.send('pets:care', info),
    roster: (roster) => ipcRenderer.send('pets:roster', roster),
    picture: (picture) => ipcRenderer.send('pets:picture', picture),
    empty: (number) => ipcRenderer.send('pets:empty', number),
    // the pet box
    barReady: () => ipcRenderer.send('pets:bar-ready'),
    barSize: (width, height) => ipcRenderer.send('pets:bar-size', { width, height }),
    onBar: on('pets:bar'),
    take: (what) => ipcRenderer.send('pets:take', what),
    release: () => ipcRenderer.send('pets:release'),
    order: (order) => ipcRenderer.send('pets:order', order),
    // the presentation window
    onMirror: on('pets:mirror'),
  },

  imgur: {
    upload: (png) => ipcRenderer.invoke('imgur:upload', png),
    remove: () => ipcRenderer.invoke('imgur:delete'),
    copy: (which) => ipcRenderer.invoke('imgur:copy', which),
    open: (which) => ipcRenderer.send('imgur:open', which),
  },

  recording: (active) => ipcRenderer.send('shortcut:recording', active),
});

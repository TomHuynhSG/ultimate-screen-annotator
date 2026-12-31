// What changed in each version, newest first, for the Changelog page in Settings.
// Every release needs an entry: a test compares the first one with package.json.
// Write for people who use the app. The lists are: added, better, fixed.

export const CHANGELOG = [
  {
    version: '1.21.1', date: '2026-12-31', title: 'Hide the toolbar with one click',
    better: [
      'The small button next to the handle of the toolbar now hides all of it, like Show toolbar in the menu of the tray or menu bar icon. Before, one button stayed on the screen. To get the toolbar back, press Ctrl+Alt+T, use that menu, double-click the tray icon (Windows) or start the app again.',
    ],
  },
  {
    version: '1.21.0', date: '2026-12-31', title: 'Record your voice in videos',
    added: [
      'Videos can have your voice: turn on Microphone at the top of the screen before you drag over the area. Use it by itself, or together with the sound of your computer (Windows). It is off until you turn it on, and your choice is remembered.',
      'While recording, the microphone in the small bar fills with green when it hears you. Click it to mute yourself, and again to go on.',
      'If your microphone cannot be used, the recording goes on without it. The microphone in the bar turns orange, and says why when you point at it.',
    ],
  },
  {
    version: '1.20.0', date: '2026-12-31', title: 'Click a window to capture it, and a toolbar you can minimise',
    added: [
      'Screenshot a window by pointing at it (Windows): the window under your mouse lights up, and a click captures all of it, also the parts behind other windows. To choose from a list as before, go to Settings > Screenshots.',
      'Minimise the toolbar with the small button next to its handle. One button stays, green while you draw. Click it to get the whole toolbar back.',
      'Double-click the icon in the system tray (Windows) to bring back a toolbar that is hidden or minimised. Starting the app again does the same.',
    ],
    fixed: [
      'Pets: the buttons to clear treats, toys and pets could stop working after dragging something out of the pet box was interrupted.',
    ],
  },
  {
    version: '1.19.0', date: '2026-12-29', title: 'Four times as many shapes, and Select at the top',
    added: [
      'More shapes: the library grew from 156 to more than 650, on the screen and in the screenshot editor. New are callouts and banners, brackets and lines, signs, people, everyday things, nature, transport, charts, UML and data models, app design, mathematics, science and floor plans.',
      'Small pictures above the shapes take you straight to a group.',
    ],
    better: [
      'The button to select, move and change drawings has a new picture and is now at the top of the toolbar, next to the mouse. Click it, then drag any drawing, resize it by its corners, or change it with the bar above it. If you had moved the button yourself, it stays where you put it.',
    ],
  },
  {
    version: '1.18.1', date: '2026-12-29', title: 'Save as remembers your folder',
    better: [
      'Screenshot editor: Save as opens in the folder you last chose there, also after a restart. To start in your usual folder instead, turn this off in Settings > Screenshots.',
    ],
  },
  {
    version: '1.18.0', date: '2026-12-29', title: 'A library of shapes, real text boxes, and drawings you can change',
    added: [
      'More shapes: press J for a library of more than 150, from hearts, stars and speech bubbles to flowcharts, software diagrams, electronics, logic gates and engineering. Search it, then drag a shape onto the screen or the screenshot.',
      'Text boxes: with the text tool, drag to draw a box and your text stays within its width. Or click and type as before, and drag a corner later to make the text flow.',
      'Double-click text to go on typing in it.',
      'A bar above your text, while you type and when you select it: nine fonts, size, bold, italic, underline, strikethrough, alignment and colour.',
      'Select, move and change now also works while you draw on the screen: press D and click any drawing. Drag its corners, or the ends of a line or arrow, to resize it.',
      'A bar above the selected drawing with what suits it: colour, thickness, dashed lines, light or solid fill, arrow and marker styles, turn, duplicate and delete.',
      'Transparency of the toolbar and of the bars above your drawings. See Settings > Toolbar.',
    ],
    better: [
      'Screenshot editor: choose the thickness on the bar at the top, for every tool that draws lines.',
      'Choosing a colour or a thickness also changes the drawing that is selected, and no longer ends typing in the screenshot editor.',
      'Text stays exactly where you typed it.',
    ],
  },
  {
    version: '1.17.0', date: '2026-12-29', title: 'Videos with sound, framed screenshots, and more to draw with',
    added: [
      'Record an area as an MP4 video, with the sound of your computer if you like (sound on Windows only). Press Alt+Shift+5.',
      'Frame: put a screenshot on a wallpaper in the style of a Mac or of Windows, with round corners, a shadow and a window bar.',
      'Pictures while you draw on the screen or a board: press I to add one or Ctrl+V to paste it, then move it, resize it and draw on it.',
      'Emoji while you draw on the screen: press M.',
      'Six styles of arrows. Choose the arrow again for the next one.',
      'Use the mouse without leaving drawing mode: press O, or click the pointer on the toolbar.',
      'Screenshot editor: move, copy and paste anything you have drawn, also from one screenshot to another.',
      'This Changelog page.',
    ],
    better: [
      'The border that makes room around a screenshot takes the colour of the picture next to it, or a colour you choose.',
      'In new installations, Esc also clears your drawings, and undo brings them back. See Settings > General.',
      'The bin that clears everything is next to auto-fade on the toolbar, unless you had moved it.',
    ],
  },
  {
    version: '1.16.0', date: '2026-12-29', title: 'Lighter on your computer',
    added: ['Clear treats and toys: a button in the pet box that leaves the pets where they are.'],
    better: [
      'What you do not use costs next to nothing. On Windows, the drawing layer sleeps while nothing is drawn.',
      'What you close gives its memory back.',
      'Undo keeps the last 200 steps.',
    ],
  },
  {
    version: '1.15.2', date: '2026-12-29', title: 'Right colours on HDR monitors',
    fixed: ['Windows: with HDR turned on, screenshots, GIFs and the presentation window could come out much too bright. They now have the right colours.'],
  },
  {
    version: '1.15.1', date: '2026-12-29', title: 'Pictures of the new projects',
    better: ['The guide on GitHub shows the five new big projects in motion. The app itself did not change.'],
  },
  {
    version: '1.15.0', date: '2026-12-29', title: 'Five more big projects',
    added: ['The pets can also build a mansion, a time machine and a roller coaster, act out light against dark, and go on a hero quest.'],
  },
  {
    version: '1.14.0', date: '2026-12-29', title: 'Big projects for the pets',
    added: ['Seven things that the pets make together, part by part: a giant robot, a spaceship, a pyramid, a tree through four seasons, a sea voyage, a portrait and a chain-reaction machine.'],
    better: [
      'Pets that are called away come back to the work, and new ones join in.',
      'The pet box shrinks to fit a low screen.',
    ],
  },
  {
    version: '1.13.0', date: '2026-12-29', title: 'A new Ruby, and Sir Stache',
    added: ['Sir Stache, a gentleman with a top hat who has afternoon tea and leads a waltz. He takes the place of Folio the book.'],
    better: ['Ruby the redback spider has a new look: two legs, six arms and a striped shirt.'],
    fixed: ['A pet that was interrupted could stay in front of the others.'],
  },
  {
    version: '1.12.0', date: '2026-12-29', title: 'Four pets from Australia',
    added: ['Tilly the kangaroo, Banjo the koala, Ruby the redback spider and Folio the book, which makes sixteen pets. The kangaroo and the koala play cricket.'],
    fixed: ['All pets could freeze when the magic hat lay close to the edge of the screen.'],
  },
  {
    version: '1.11.0', date: '2026-12-29', title: 'Run at startup', note: 'Came out together with 1.12.0.',
    added: ['Run at startup: turn it on from the tray or menu bar icon, or in Settings > General.'],
    fixed: ['The portable app now opens at sign-in too. Before, it pointed to a temporary copy that was gone by then.'],
  },
  {
    version: '1.10.0', date: '2026-12-29', title: 'Wild toys, treats and games for the pets',
    added: [
      'Ten toys, such as a flying saucer, a cannon, a disco ball and a magic hat.',
      'Six treats, such as a giant cake and tiny tea, which change the size of a pet for a while.',
      'Eight games for everyone, such as tug of war, musical chairs and a space trip.',
    ],
  },
  {
    version: '1.9.1', date: '2026-12-29', title: 'Wording for everyone who presents',
    better: ['Settings speak of your audience instead of students.'],
  },
  {
    version: '1.9.0', date: '2026-12-29', title: 'Pets that keep busy by themselves',
    added: [
      'Weather, nights, presents, fireworks, picnics and games happen by themselves while nobody plays with the pets or draws.',
      'The screen stays on for the pets, up to an hour after you last used the computer.',
    ],
    better: ['Hungry pets bring their own lunch.'],
    fixed: [
      'A mouse left next to a pet kept it waiting forever.',
      'A pet could get stuck on the wall, and hide and seek could go on with nobody looking.',
    ],
  },
  {
    version: '1.8.0', date: '2026-12-29', title: 'Record an area as a GIF',
    added: [
      'Press Alt+Shift+4 and drag over an area to record it, at 5 to 30 frames per second. Your drawings and the mouse pointer are in it, the toolbar is not.',
      'The GIF is saved and copied by itself. You can also drag it into another app, save it elsewhere or delete it.',
    ],
  },
  {
    version: '1.7.0', date: '2026-12-29', title: 'Four special pets, weather and new toys',
    added: [
      'A jelly, a spirit, a robot and a ninja hamster, each with tricks of its own. That makes twelve pets.',
      'Sun and moon, a rain cloud, a butterfly, a trampoline, ice cream and star candy.',
    ],
    fixed: ['Choosing another group game starts it at once, instead of after the one being played.'],
  },
  {
    version: '1.6.0', date: '2026-12-29', title: 'Pixel pets',
    added: [
      'Eight pets that live on your screen, or in the window you present. Press Alt+Shift+K for the pet box.',
      'Stroke, poke, carry, throw and feed them. They make friends and play together: thirteen group games.',
      'Toys and treats, and a page of their own in Settings.',
    ],
  },
  {
    version: '1.5.0', date: '2026-12-29', title: 'Compare pictures, emoji and marker styles',
    added: [
      'Screenshot editor: add more pictures by pasting, dropping or choosing a file, then move, resize and line them up.',
      'Screenshot editor: emoji, with a search by name.',
      'Six styles for numbered markers, with numbers or letters.',
      'Settings > Display: arrange the buttons of both toolbars, or hide the ones you do not use.',
      'Settings > Presentation window: the colour and thickness of the outline, and how smooth the picture is.',
    ],
    fixed: ['A shortcut that is new in an update no longer takes a key that you already use.'],
  },
  {
    version: '1.4.0', date: '2026-12-29', title: 'An outline around the window you present',
    added: ['An orange outline shows you what is being shared. Your audience does not see it, and it is not in screenshots.'],
  },
  {
    version: '1.3.1', date: '2026-12-29', title: 'About me',
    added: ['The About me page in Settings, with a link to Ko-fi.'],
  },
  {
    version: '1.3.0', date: '2026-12-29', title: 'Present one window with its drawings',
    added: [
      'Windows: share a single window in Teams with your drawings on it, instead of the whole screen. Press Alt+Shift+P.',
      'Resize the toolbar by dragging its bottom right corner.',
    ],
    better: ['The toolbar is more compact on small screens.'],
    fixed: ['Screenshots are copied right after each change. This used to take a second, and sometimes never finished.'],
  },
  {
    version: '1.2.0', date: '2026-12-29', title: 'Imgur, and a new toolbar',
    added: [
      'Upload to Imgur from the screenshot editor, and delete the picture again.',
      'A new toolbar with a Draw / Stop button, and tooltips that show the shortcuts.',
    ],
    better: [
      'Screenshot shortcuts are now Alt+Shift+1, 2 and 3 instead of Ctrl+Alt. Keys that you chose yourself stay.',
      'Settings show shortcuts in orange, and those that another app already uses in red.',
      'The highlighter is more see-through.',
    ],
    fixed: ['The text-fitting highlighter could come out too tall on a busy computer, or next to another column of text.'],
  },
  {
    version: '1.1.0', date: '2026-12-29', title: 'First public version',
    added: [
      'Draw over any app: pen, text-fitting highlighter, laser pointer, shapes, text, numbered markers, auto-fade, whiteboard and blackboard, with shortcuts you can change.',
      'Screenshots of an area, a window or the whole screen, to annotate, blur or black out. They are copied by themselves.',
    ],
  },
];

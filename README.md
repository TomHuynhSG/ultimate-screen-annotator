<div align="center">

<img src="assets/icon.png" width="96" alt="">

# Ultimate Screen Annotator

Draw on top of anything on your screen while you present, teach or explain,<br>
take screenshots you can mark up, censor and paste anywhere,<br>
and record videos and GIFs.

![Platforms: Windows and macOS](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-1d6b4d)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-1d6b4d)](LICENSE)

[**Download**](https://github.com/TomHuynhSG/ultimate-screen-annotator/releases/latest) · [Quick start](#quick-start) · [All shortcuts](#all-shortcuts) · [Report a problem](https://github.com/TomHuynhSG/ultimate-screen-annotator/issues)

</div>

For talks, meetings, demos, lessons, video calls and tutorials: anywhere you show your screen and want people to see what you mean.

![A slide with a highlighted sentence, numbered markers, a circle and an arrow drawn over it, and the floating toolbar on the left](docs/images/drawing.png)

- **Draw over any app** with a pen, highlighter, laser pointer, arrows, shapes, text, numbered markers, emoji and your own pictures, without leaving your slides or video call.
- **More than 650 shapes** to search and drag onto the screen: from hearts, speech bubbles and signs to charts, flowcharts, UML, electronics, mathematics, science and floor plans.
- **Change anything you have drawn:** move it, drag its corners, and choose its colour, thickness, fill or font on the bar above it.
- **Quick to reach:** every tool has a shortcut, and you can change all of them.
- **The mouse is one key away:** click and scroll in your app, then go on drawing. Everything stays where it is.
- **Cleans up after itself:** drawings can fade away after a few seconds.
- **A toolbar that keeps out of the way:** hide it with one click, resize it, make it see-through, and keep only the buttons you use.
- **Screenshots** of an area, the whole screen or a window that you point at, copied automatically and ready to annotate, blur, black out or decorate with emoji. Move, copy and paste what you have drawn. Put it on a wallpaper with one click. Add more pictures to compare them side by side.
- **Record an area as a video**, with the sound of your computer (Windows), your microphone, both or neither, or as a **GIF**, to show how something is done.
- **Share a link:** upload a screenshot to Imgur with one click, and its link is copied for you.
- **Share one window in Teams, drawings included**, without sharing your whole screen (Windows).
- **Whiteboard and blackboard** one key away.
- **Light:** features you never use, such as the pets, take no processing power and next to no memory.
- **Always ready:** it can open by itself when you sign in, and waits in the system tray or the macOS menu bar.
- **Pixel pets** to keep everyone company in a break or before you start. They have a life of their own, for a minute or a whole hour: they start a band, love fireworks, and build a giant robot together, part by part.
- **Private by design:** works offline, with no account and no tracking. Nothing leaves your computer unless you click **Upload to Imgur**.

## Contents

- [What's new](#whats-new)
- [See it in use](#see-it-in-use)
- **Getting started**
  - [Install](#install)
  - [Quick start](#quick-start)
  - [Run at startup](#run-at-startup)
- **Using it**
  - [Drawing on the screen](#drawing-on-the-screen): tools, shapes, text, changing a drawing, emoji, pictures, highlighter, auto-fade, boards, toolbar
  - [Screenshots](#screenshots): a window with one click, the editor, framing, comparing pictures, copying, Imgur
  - [Recording a video](#recording-a-video): with the sound of your computer, your voice, or neither
  - [Recording a GIF](#recording-a-gif)
  - [Presenting in Microsoft Teams](#presenting-in-microsoft-teams)
  - [Pets](#pets): needs, games, big projects, who is who, treats and toys
- **Reference**
  - [All shortcuts](#all-shortcuts)
  - [Settings](#settings)
  - [Light on your computer](#light-on-your-computer)
- **About the project**
  - [Development](#development)
  - [Contributing](#contributing)
  - [Licence](#licence)
  - [Support this project](#support-this-project)
  - [Author](#author)

## What's new

**1.21.1: hide the toolbar with one click.** The small **–** next to the handle now hides the whole toolbar, where one button used to stay. **Ctrl+Alt+T** brings it back. [Toolbar](#toolbar)

**1.21.0: record your voice in videos.** Turn on **Microphone** before you drag over the area, by itself or together with the sound of your computer. A small level shows that it hears you, and a click mutes it for a while. [Recording a video](#recording-a-video)

![A red outline around the recorded area, and the recording bar with the time, the file size, a speaker, a microphone with its level, Stop and Discard](docs/images/video-bar.png)

**1.20.0: click a window to capture it, and a toolbar that is easy to put away.**

**Point at a window.** On Windows, press **Alt+Shift+2** and the window under your mouse lights up. Click to capture all of it, also the parts behind other windows. Prefer the list with pictures? Choose it in **Settings > Screenshots**. [Capturing a window](#capturing-a-window)

![A window lit up with a green outline and its name in the middle, while everything around it is darker](docs/images/window-point.png)

**Out of the way.** The small **–** next to the handle of the toolbar hides it. Press **Ctrl+Alt+T**, double-click the icon in the system tray (Windows) or start the app again to get it back. [Toolbar](#toolbar)

**1.19.0: four times as many shapes, and Select at the top.** All of it works both while you draw on the screen and in the screenshot editor.

**More than 650 shapes.** Press **J** for the library, now in 21 groups: popular shapes, callouts, signs, people, charts, flowcharts, UML, networks, app design, electronics, engineering, mathematics, science, floor plans and more. Go to a group with the small pictures at the top, or search by name, then drag a shape to where you want it. [More shapes](#more-shapes)

![A whiteboard with a diagram made of shapes from the library, and the list of shapes with its search box and a row of groups next to it](docs/images/shapes.png)

**Select, next to the mouse.** The button to select drawings has a new picture at the top of the toolbar. Click it or press **D**, then drag any drawing to move it, pull a corner to resize it, or use the bar above it, which offers what suits that drawing. [Changing a drawing](#changing-a-drawing)

![A selected rectangle with a light fill, a handle at each corner, and a bar with colour, thickness, dashes, fill, duplicate and delete](docs/images/change.png)

**1.18.1: Save as remembers your folder.** In the screenshot editor, **Save as…** opens in the folder you last chose there. To start in your usual folder instead, turn this off in **Settings > Screenshots**. [The editor](#the-editor)

**1.18.0: a library of shapes, real text boxes, and drawings you can change.** It brought the first 156 shapes, and the bar above a selected drawing with its colour, thickness, dashes and fill. In the screenshot editor, the thickness is on the bar at the top.

**Real text boxes.** Drag with the text tool to draw a box, and your text stays within its width. Double-click any text to go on typing. The bar above it has fonts, size, bold, italic, underline, strikethrough, alignment and colour. [Text](#text)

![A text box on a slide while typing, with a handle at each corner and the bar for font, size and style above it](docs/images/text-box.png)

**See-through bars.** Choose how transparent the toolbar and the bars above your drawings are, in **Settings > Toolbar**. A bar turns solid while you point at it. [Toolbar](#toolbar)

**1.17.0: record videos with sound, frame your screenshots, and more to draw with.** Record an area as an [MP4 video](#recording-a-video), with or without the sound of your computer. Put a screenshot on a [wallpaper](#framing-a-screenshot) in the style of a Mac or of Windows. Use [emoji](#emoji), [pictures](#pictures) and six kinds of [arrows](#tools) on the screen. Press **O** to [use the mouse](#toolbar) while your drawings stay. In the screenshot editor, [move, copy and paste](#moving-and-copying-drawings) what you have drawn. Settings has a **Changelog** page.

**1.16.0: lighter on your computer.** What you do not use now costs next to nothing, and what you close gives its memory back. On Windows the app needs about a third less memory while it waits. The pet box also has a new button, **Clear treats and toys**, which leaves the pets where they are. [How it stays light](#light-on-your-computer)

**1.15.2: right colours on HDR monitors (Windows).** With HDR turned on, a browser showing anything HDR, such as some YouTube videos, came out much too bright, with light parts turned white. Screenshots, GIFs and the presentation window now have the right colours. [More about HDR](#hdr-monitors)

**1.14.0 and 1.15.0: the pets have big plans.** Together they build a giant robot, a spaceship, a mansion or a roller coaster, part by part. There are twelve such projects. [All the projects](#big-projects)

For earlier versions, open **Settings > Changelog** or see the [Releases page](https://github.com/TomHuynhSG/ultimate-screen-annotator/releases).

## See it in use

**Mark up a screenshot** and hide what others should not see. [Screenshots](#screenshots)

![Quiz results with names blacked out, email addresses blurred and a comment highlighted](docs/images/editor.png)

**Record an area as a video or a GIF.** Show how something is done, and draw on it while you do. This GIF was recorded with the app itself. [Recording a video](#recording-a-video) · [Recording a GIF](#recording-a-gif)

![A slide looks for 23 in a list by halving it; the answer is then circled in red, with an arrow and the words Found it!](docs/images/record.gif)

**Share one window in Teams, with your drawings on it.** An orange outline that only you can see shows what is being shared. [Presenting in Microsoft Teams](#presenting-in-microsoft-teams)

| On your screen | What everyone else sees in Teams |
|---|---|
| ![A slide with drawings, the toolbar, and an orange outline around the shared window](docs/images/presenting.png) | ![The same slide and drawings, without the toolbar or the outline](docs/images/presented.png) |

**Pixel pets for the quiet minutes.** Let them out during a break, while people arrive or while they work on a question, and see what they get up to. [Pets](#pets)

| Sixteen friends, no plan | Light a firework |
|---|---|
| ![Five pixel pets building a tower on each other's heads; it wobbles and falls over](docs/images/pets-tower.gif) | ![A rocket goes up at night and each pet reacts in its own way](docs/images/pets-firework.gif) |

## Install

Get the latest version from the [Releases page](https://github.com/TomHuynhSG/ultimate-screen-annotator/releases/latest).

**Windows 10 or 11:** run `Ultimate-Screen-Annotator-Setup-<version>.exe`, or use the `Portable` version, which needs no installation. The app is not signed with a paid certificate, so Windows warns you the first time: choose **More info**, then **Run anyway**.

**macOS 13 or later:** download the `arm64` `.dmg` for Apple silicon (M1 or later) or the `x64` one for Intel. Open it and drag the app to Applications. Try to open it once, then allow it in **System Settings > Privacy & Security > Open Anyway**. Screenshots and the text-fitting highlighter need the **Screen Recording** permission, which macOS asks for at your first screenshot. Reopen the app after allowing it. If you turn on the microphone for a video, macOS asks for the **Microphone** permission too.

> [!NOTE]
> The macOS version is built from the same code. Drawing has been tested on a Mac with Apple silicon, but screenshots and recording have not yet. On macOS, videos can have your microphone, but not the sound of the computer. Reports are welcome.

## Quick start

Shortcuts below are the defaults, and every one can be changed. On macOS, **Ctrl+Alt** is **⌃⌥**, **Alt+Shift** is **⌥⇧**, and **Ctrl** on its own is **⌘**.

1. Press **Ctrl+Alt+D** in any app. Your mouse is now a pen.
2. Press a single key to switch tool (**A** for arrow, **R** for rectangle), or use the floating toolbar.
3. Press **Esc** to stop. This clears your drawings, and **Ctrl+Alt+Z** brings them back. To use the mouse and keep them on screen, press **O** instead. To keep them every time, turn off **Clear drawings when I stop drawing** in **Settings > General**.

To take a screenshot, press **Alt+Shift+1** and drag over an area. It is copied at once, and opens in an editor where you can draw on it.

To record a video instead, press **Alt+Shift+5**, drag over an area, and press it again when you are done. To talk along, turn on **Microphone** at the top of the screen before you drag. **Alt+Shift+4** does the same for a moving GIF.

The app runs in the background. Its icon in the system tray (menu bar on macOS) has a menu with the main commands, Settings and Quit. On Windows, clicking the icon starts or stops drawing, and double-clicking it brings back a hidden toolbar. Starting the app again does the same.

### Run at startup

To have the app open by itself whenever you sign in to your computer, do one of these:

- Click its icon in the menu bar on macOS, or right-click it in the system tray on Windows, and tick **Run at startup**.
- Turn on **Run at startup** in **Settings > General**.

Both always show what your system will really do, also if you change it in Task Manager on Windows or in System Settings on macOS.

- **macOS says no?** Turn on Ultimate Screen Annotator in **System Settings > General > Login Items**.
- **Portable version on Windows:** keep the file where it is. After moving or replacing it, turn this on again.

![General page in Settings on a Mac, with Run at startup turned on](docs/images/settings-general.png)

## Drawing on the screen

### Tools

| Tool | What it does |
|---|---|
| Pen | Smooth freehand lines |
| Highlighter | See-through marker that fits itself to lines of text |
| Laser pointer | Glowing dot with a short trail while you press; leaves nothing behind |
| Arrow | Drag to draw. Six styles; choose the tool again for the next one |
| Line, rectangle, ellipse, triangle | Drag to draw |
| More shapes | A library of more than 650. Drag one out, or choose it and then click or drag |
| Text | Click and type, or drag to draw a text box first. **Enter** finishes, **Shift+Enter** starts a new line |
| Numbered marker | Each click places the next number: 1, 2, 3… or A, B, C… Six styles; choose the tool again for the next one |
| Emoji | Choose one from the list, then click to place it, or drag to make it bigger |
| Picture | Add one from a file, or paste it, then move, resize and draw on it |
| Eraser | Drag over drawings to remove them whole |
| Select, move and change | Click a drawing to move it, resize it or change how it looks |

- Hold **Shift** for straight lines, squares and circles.
- There are 8 colours, which you can change, and 5 thicknesses. The highlighter remembers its own colour.
- Undo and redo cover drawing, erasing and clearing.
- A tool's own system-wide shortcut, such as **Ctrl+Alt+P** for the pen, starts drawing with it straight away. Press it again to stop.
- Drawing works on every connected monitor.

**Number the steps in your own style.** Choose the numbered marker again to go through its six styles, or pick one from the small bar.

![Numbered markers as outlined circles, a filled square, a plain number and an outlined square, with the style bar above](docs/images/markers.png)

**Arrows come in six styles too:** with an open or a solid head, tapered, pointing both ways, starting with a dot, or dashed. Choose the arrow again for the next one.

![Six arrows in the editor: open, solid, tapered, with two heads, with a dot and dashed, and the bar to choose between them](docs/images/arrows.png)

### More shapes

Press **J** while drawing, or click the shapes button on the toolbar.

![A whiteboard with a diagram made of shapes from the library, and the list of shapes with its search box next to it](docs/images/shapes.png)

1. **Find a shape:** click a small picture at the top to go to its group, or just start typing. Other names work too: *if* finds the decision of a flowchart.
2. **Drag it** to where you want it. Or click it, then click on the screen for the usual size, or drag to choose the size. Hold **Shift** to keep its proportions.
3. **Make it yours** with the bar above it: colour, thickness, dashed lines, a light or solid fill, and a quarter turn.

| Group | Some of its shapes |
|---|---|
| Popular | Heart, star, speech bubbles, check mark, thumbs up, light bulb, target, trophy |
| Basic shapes | Diamond, hexagon, ring, arch, cube, cylinder, cone, pyramid |
| Block arrows | One, two, three and four ways, curved, fork, swap, cycle |
| Callouts and banners | Speech bubbles with the tail on any side, labels, ribbon, price tag, ticket |
| Brackets and lines | Brackets, braces, wavy line, connectors, hand-drawn circle and underline |
| Symbols and signs | Information, warning, no entry, checkboxes, currencies, musical notes |
| People and hands | People, presenter, walking person, pointing finger, faces |
| Everyday things | Calendar, camera, book, pencil, shopping cart, coffee, puzzle piece |
| Nature and weather | Rain, snowflake, mountains, tree, leaf, flower, paw |
| Transport and places | Car, truck, plane, traffic light, shop, factory, bank |
| Business and charts | Bar, line and pie charts, Venn diagram, table, timeline, organisation chart, mind map |
| Flowchart | Process, decision, document, data, database, start and end, gateways |
| UML and data models | Class, actor, use case, lifeline, inheritance, entity, crow's foot |
| Software and networks | Server, laptop, browser window, container, API, neural network, topologies |
| App and web design | Text field, button, toggle, dialog, tabs, play and pause, Wi-Fi |
| Electronics | Resistor, capacitor, diode, transistor, relay, motor, lamp, ground |
| Logic gates | AND, OR, NOT, NAND, NOR, XOR, XNOR, multiplexer |
| Engineering | Spring, pump, valve, beam supports, loads, truss, bolt, bearing, gears |
| Mathematics | Sum, integral, square root, pi, coordinate axes, curves, protractor |
| Science | Atom, flask, molecule, DNA, cell, magnet, lenses, pulley |
| Floor plans | Door, window, stairs, bed, sofa, table, bath, stove |

Like the list of emoji, the library is never in screen shares, screenshots or recordings.

### Text

Choose the text tool (**T**), then:

- **Click and type** for text on one line, which grows as you type.
- **Drag to draw a box** for text of a certain width. Your words go on to the next line inside it, and the box grows downwards.
- **Change your mind later:** drag a corner of any text to make it flow within a new width.
- **Double-click** any text to go on typing in it.

![A text box on a slide while typing, with a handle at each corner and the bar for font, size and style above it](docs/images/text-box.png)

The bar above the text is there while you type and when you select it. It has nine fonts, the size, **bold** (Ctrl+B), *italic* (Ctrl+I), underline (Ctrl+U), strikethrough, alignment and colour. Your next text starts with the same style.

### Changing a drawing

Press **D**, or click the select button at the top of the toolbar, and click a drawing. Take hold of an empty shape by its outline; once it is selected, anywhere inside will do.

![A selected rectangle with a light fill, a handle at each corner, and a bar with colour, thickness, dashes, fill, duplicate and delete](docs/images/change.png)

- **Drag it** to move it.
- **Drag a corner** to resize it, or one end of a line or an arrow to point it elsewhere. Hold **Shift** to keep the proportions, or to keep a line straight. The thickness stays the same.
- **Use the bar above it.** It only offers what suits the drawing:

| Drawing | On its bar |
|---|---|
| Pen, line | Colour, thickness, dashed |
| Rectangle, ellipse, triangle | Colour, thickness, dashed, no, light or solid fill |
| Shape from the library | The same, and a quarter turn |
| Arrow | Colour, thickness, six styles |
| Numbered marker | Colour, thickness, six styles, numbers or letters |
| Text | Font, size, bold, italic, underline, strikethrough, alignment, colour |

Every bar can also **duplicate** or **delete** the drawing. The keys for colours (**1** to **8**) and thickness (**[** and **]**) change it too. **Delete** removes it, **Esc** lets go of it, and undo covers all of this.

### Emoji

Press **M** while drawing, or click the smiley on the toolbar. Pick an emoji from the list, or just start typing to search about 1,800 by name (**Enter** picks the first). You can also paste any emoji into the search box. Then click to place it, as often as you like. Choose the tool again for another one.

The list is never in screen shares, screenshots or recordings, so your audience only sees the emoji that you place.

![A slide with 23 circled in red, a blue arrow and a party popper, and the list of emoji next to it](docs/images/emoji-screen.png)

### Pictures

Put a diagram, a map or a photo on the screen, or on the whiteboard or blackboard, and explain it with your pen.

![A blackboard with a picture of mountains, sea and clouds, with arrows and words in chalk that explain the water cycle; the picture is selected and has a handle at each corner](docs/images/picture-board.png)

- **Add one:** press **I** while drawing, or click the picture button on the toolbar, and choose one or more files. Or press **Ctrl+V** with any tool to paste what you have copied, such as a screenshot.
- **Drag** it to move it, or drag a corner to resize it. What you have drawn on it comes along. Pictures snap into line with each other; hold **Alt** to place them freely.
- **Then choose a pen** and draw on it. Press **I** to take hold of your pictures again, and once more to add another one.
- **Remove** the selected picture with **Delete** or the ✕ above it. **Esc** lets go of it.

The eraser and auto-fade leave pictures alone. Your audience sees them wherever your drawings are seen, also in the [presentation window](#share-one-window-with-its-drawings).

### Highlighter that fits the text

Move the highlighter over a line of text and it takes on the height of that line. Drag, and the stroke stays straight and covers the line neatly even if your hand wobbles. Away from text it draws freely; hold **Shift** to draw freely over text too.

It works on the live screen and in the screenshot editor. You can turn it off in Settings.

### Auto-fade

Turn it on with **F** while drawing (**Ctrl+Alt+F** from any app), and new drawings disappear by themselves. You choose how long they stay and how long the fade takes. By default the countdown waits until you pause, so a sentence does not vanish while you are still writing it.

### Whiteboard and blackboard

**W** and **B** cover the screen with a clean board. Each board keeps its own drawings, separate from those on the screen, until you clear them. Auto-fade leaves boards alone unless you choose otherwise.

| Explain on a whiteboard | Walk through an idea on a blackboard |
|---|---|
| ![A right triangle with labelled sides and the formula c² = a² + b² circled in red](docs/images/whiteboard.png) | ![A binary search tree in white, with the path to number 6 in yellow](docs/images/blackboard.png) |

### Toolbar

![The toolbar at rest, with a green Draw button, and the full toolbar while drawing, with a tooltip showing the arrow tool and its keys](docs/images/toolbar.png)

The floating toolbar has every tool, and shrinks to a few buttons when you are not drawing.

- **Draw** starts drawing, and **Stop** ends it.
- **Use the mouse in between:** click the mouse pointer (or press **O**) to click, scroll and type in your apps as usual. Your drawings and the toolbar stay as they are. Choose any tool, click the pointer again or press **Ctrl+Alt+D** to go on drawing. A whiteboard is put aside meanwhile, and comes back.
- **Clear everything** with the bin, right after auto-fade. It is also there when you are not drawing.
- **Point at any button** to see its name and shortcut.
- **Move it** by the handle at its end.
- **Hide it** with the small **–** next to that handle, or press **Ctrl+Alt+T**. Shortcuts keep working. To get it back, press **Ctrl+Alt+T** again, tick **Show toolbar** in the menu of the tray or menu bar icon, double-click the tray icon (Windows), or start the app again.
- **Resize it** by dragging its bottom right corner, from 70% to 160%. Double-click the corner for normal size.
- **See through it:** set **Transparency** in **Settings > Toolbar**, up to 80%. The bars above your drawings follow, also in the screenshot editor. Each one turns solid while you point at it.

![The toolbar at small, normal and large size](docs/images/toolbar-sizes.png)

**Keep only the buttons you use.** **Settings > Display** shows the floating toolbar and the toolbar of the screenshot editor as they look:

- **Drag** a button to move it.
- **Click** a button, or drag it to **Hidden**, to take it off the toolbar. Click it there to bring it back.
- Hidden tools still work with their shortcuts. **Restore defaults** puts everything back.

![Display page: both toolbars, with the laser pointer, triangle and black hidden from the floating one](docs/images/settings-display.png)

It stays where you put it, at the size you chose, the next time you open the app. It can be vertical, horizontal or hidden, and is left out of screen shares by default.

## Screenshots

| Capture | Shortcut |
|---|---|
| **An area:** the screen freezes and you drag over the part you want | Alt+Shift+1, or **S** while drawing |
| **A window:** point at it, and it lights up; click to capture it | Alt+Shift+2 |
| **The whole screen** that the mouse is on | Alt+Shift+3 |

Area and whole-screen captures include your drawings. Window captures do not. The toolbar is never in the picture.

### Capturing a window

Press **Alt+Shift+2** and point at a window. It lights up and shows its name. Click to capture it, or press **Esc** to cancel.

![A window lit up with a green outline and its name in the middle, while everything around it is darker](docs/images/window-point.png)

A window is captured whole, also where other windows cover it. To choose from a list with pictures of your open windows instead, go to **Settings > Screenshots > Choosing a window**. On macOS you always choose from the list. Minimised windows cannot be captured.

### HDR monitors

On Windows, screenshots, videos, GIFs and the [presentation window](#share-one-window-with-its-drawings) have the same colours as an ordinary monitor would show, also of a browser with HDR pictures or videos on the page. There is nothing to set up: the app checks each monitor by itself, and notices when you turn HDR on or off.

- Parts of an HDR picture or video that are brighter than ordinary white become white, because the files made here are not HDR.
- The small previews in the list of windows may still look too bright. The screenshot itself does not.

### The editor

Each screenshot opens in its own window, with the same tools and keys as the screen (except the laser pointer), plus:

- **The bar at the top** has the thickness of the chosen tool, the six styles of arrows (**A**) and numbered markers (**N**), and numbers or letters.
- **[More shapes](#more-shapes)** (**J**), **[text boxes](#text)** (**T**) and **[changing a drawing](#changing-a-drawing)** (**D**) work as they do on the screen. Here you can also copy drawings. See [Moving and copying drawings](#moving-and-copying-drawings).
- **Pictures** (**I**): add more pictures and compare them in one image. See [Comparing pictures](#comparing-pictures).
- **Emoji** (**M**): choose one from the list, or just start typing to search about 1,800 by name (Enter picks the first). Click the picture to place it, or drag to make it bigger. You can also paste any emoji into the search box.
- **Blur** (**U**): averages an area until the detail is really gone, not just softened.
- **Black out** (**K**): covers an area with solid black. The safest choice for passwords and names.
- **A border that adjusts itself:** draw or type past the edge and a border appears to make room, so nothing is cut off. It takes the colour of the picture next to it, unless your drawing would not show on that, or always one colour that you choose. It shrinks back when nothing is out there.
- **A frame:** put the screenshot on a wallpaper in the style of a Mac or of Windows. See [Framing a screenshot](#framing-a-screenshot).

| Key | Action |
|---|---|
| Ctrl+S | Save as PNG in your screenshots folder; again to update the same file |
| Ctrl+Shift+S | Save as: choose the name and place, PNG or JPEG. It opens in the folder you chose last time, unless you turn that off in **Settings > Screenshots** |
| Ctrl+C | Copy the whole picture, or only the selected drawing |
| Ctrl+V | Paste a copied drawing, or add a picture from the clipboard |
| Delete | Remove the selected drawing or picture |
| Esc | Let go of what is selected. Otherwise close; asks first if you have changes that were neither saved nor copied |

#### Moving and copying drawings

Press **D**, or click the select button at the top of the toolbar. [Changing a drawing](#changing-a-drawing) tells how to resize it and change its look. Also:

- **Drag** any drawing to move it: a line, shape, text, marker, emoji, highlight, blur or black-out.
- **Ctrl+C** copies the selected drawing and **Ctrl+V** pastes it, as often as you like, also in the editor of another screenshot.
- **Delete** removes it, and **Ctrl+Z** undoes any of this.
- Added pictures can be moved, copied and resized this way too, together with the drawings on them.

![The editor with a circled number, an arrow and the words Found it!, which are selected and can be dragged](docs/images/move.png)

A copied drawing can only be pasted in this app. For other apps, the clipboard still holds the whole picture. To copy that yourself, press **Esc** first or click **Copy**. Once you copy something else, such as a picture in another app, **Ctrl+V** pastes that instead.

> [!NOTE]
> Moving a blur or black-out uncovers what was under it.

#### Emoji

| Add emoji to a screenshot | Choose one from the list |
|---|---|
| ![Quiz results with clapping, strong arm and target emoji beside the comments, and a party popper](docs/images/emoji.png) | ![The emoji list, with a search box and common emoji for feedback, pointing, faces and things](docs/images/emoji-list.png) |

**Find any emoji by name**, here with a search for *happy*:

![Searching for happy in the emoji list](docs/images/emoji-search.png)

### Framing a screenshot

Click **Frame** at the bottom of the editor and choose a wallpaper: eight in the style of a Mac, five in the style of Windows, and two plain ones. They were all made for this app.

![The editor with a screenshot on a colourful wallpaper, with round corners, a shadow and the bar of a Mac window, and the panel with all wallpapers](docs/images/frame.png)

- **Padding**, **Corners** and **Shadow** set how the screenshot sits on the wallpaper.
- **Window bar** adds a title bar on top, with the coloured buttons of a Mac or the thin ones of Windows. It takes the colour of the top of your picture. Leave it off if the picture already shows a title bar.
- **Border** is in the same panel: **Match the picture**, or turn that off and choose a colour.

The app remembers your choices, but each new screenshot starts without a frame. To frame all of them, turn on **Settings > Screenshots > Frame every screenshot**.

### Comparing pictures

![Results of two quizzes in one picture, with buttons to place and size the added one](docs/images/compare.png)

1. **Add a picture** in any of these ways: press **Ctrl+V** to paste one, drop a file onto the editor, or press **I** and click **Add picture**. To compare two screenshots, take both, then go back to the editor of the first one and paste: the second is already on your clipboard.
2. It lands next to the screenshot. **Drag it** wherever you like: it snaps into line, and the border grows to make room. Hold Alt to place it freely.
3. Use **Left**, **Right**, **Above** and **Below** to place it with one click, and **Same height** or **Same width** to match the screenshot. Drag a corner to resize it.

You can draw on added pictures, and blur or black out parts of them. Those drawings move along with the picture. Press **I** to move a picture again later, and **Delete** to remove the selected one.

### Automatic copying

With **Copy automatically** on (the default), the clipboard always holds the latest version: right after capture, and again after every change. Just switch to Teams, Word or an email and paste.

> [!WARNING]
> **Hiding something private?** The first copy is made before you blur anything. If Windows clipboard history (Win+V) or a clipboard manager is on, that earlier version stays in it. Turn off Copy automatically before taking sensitive screenshots.

### Uploading to Imgur

Click **Upload to Imgur** in the editor to put the picture online. A pop-up shows the image link and its Imgur page, and the image link is copied to the clipboard, replacing the picture. **Delete from Imgur** in the same pop-up takes it down again; once you close the editor, the app can no longer do that for you.

The first time, you are asked for a Client ID, which Imgur gives to each app or user: [register for one](https://api.imgur.com/oauth2/addclient) with an Imgur account, choose anonymous usage if asked, and paste it in. You can change it later in Settings.

![The Imgur pop-up with an image link and a page link, each with Copy and Open buttons](docs/images/imgur.png)

> [!WARNING]
> Anyone with the link can see an uploaded picture. Check it for names, grades and other private details first.

## Recording a video

Show how something is done instead of describing it, for as long as it takes.

1. Press **Alt+Shift+5**, or click the camera on the toolbar.
2. At the top of the screen, choose the **frames per second** (15, 30 or 60) and turn **Computer sound** and **Microphone** on or off. Green is on. Your choices are remembered.
3. **Drag over the area.** Recording starts straight away. A red outline shows the area, and a small bar shows the time, the size of the file so far and what sound is recorded.
4. Press **Alt+Shift+5** again, or click **Stop**. **Discard** throws the recording away.

| Choose the frame rate and the sound, then drag over an area | Stop when you are done |
|---|---|
| ![Selecting part of a slide, with 15, 30 and 60 frames per second and buttons for Computer sound and Microphone at the top, both on](docs/images/video-pick.png) | ![A red outline around the recorded area, and a bar with the time, the file size, a speaker, a microphone with its level, Stop and Discard](docs/images/video-bar.png) |

The video is saved as an MP4 file (H.264 and AAC) in your screenshots folder, and plays in browsers, PowerPoint, Teams and nearly everything else. With **Copy automatically** on, it is also copied as a file. It then opens in a window where you can play it, copy it, save it elsewhere or delete it. To drag it into another app, take hold of its size and length at the bottom left.

![The finished video in a player, with its size and length, and buttons to delete it, show the file, save it elsewhere or copy it](docs/images/video-result.png)

- **Computer sound** is everything your computer plays, such as a video or a call. This works on Windows only.
- **Microphone** is your voice, from the microphone your system uses by default. It is off until you turn it on. While recording, the microphone in the bar fills with green when it hears you; click it to mute yourself, and again to go on. If it is orange, your voice is not recorded: point at it to see why. You can record both together.
- Plug in your headphones or choose other speakers before you start, not while recording.
- You can draw while recording, also on the whiteboard. Your drawings, the mouse pointer and pets are in the video; the toolbar, the outline and the recording bar are not. Recent macOS versions may show them anyway.
- The screen stays on while you record. A recording stops and saves itself after 3 hours.
- A very large area full of movement may get fewer frames than you chose. It still plays at the right speed, and in step with the sound. On our test computer, 1600 x 900 reached 58 frames per second, and a whole 5120 x 1440 screen about 19.
- Areas larger than about 9 million pixels, such as a whole 5K screen, are made a little smaller to fit the format.

**Video or GIF?** A video is smoother, sharper in colour and much smaller for its length. A GIF plays by itself in documents, chats and web pages, without sound.

## Recording a GIF

For short clips that play by themselves.

1. Press **Alt+Shift+4**, or click the record button on the toolbar.
2. Choose the **frames per second** at the top of the screen: 5, 10, 15, 20 or 30. Your choice is remembered. More frames look smoother, but make a bigger file.
3. **Drag over the area.** Recording starts straight away. A red outline shows the area, and a small bar shows the time and the size of the file so far.
4. Press **Alt+Shift+4** again, or click **Stop**. **Discard** throws the recording away.

| Choose the frame rate, then drag over an area | Stop when you are done |
|---|---|
| ![Selecting part of a slide, with 5, 10, 15, 20 and 30 frames per second to choose from at the top](docs/images/record-pick.png) | ![A red outline around the recorded area, and a bar with the time, the file size, Stop and Discard](docs/images/record-bar.png) |

The GIF is saved in your screenshots folder and, with **Copy automatically** on, copied as a file. It then opens in a window where you can copy it, drag it into another app, save it elsewhere or delete it.

![The finished recording, with its size and length, and buttons to delete it, show the file, save it elsewhere or copy it](docs/images/record-result.png)

- You can draw while recording, also on the whiteboard. Your drawings, the mouse pointer and pets are in the GIF; the toolbar, the outline and the recording bar are not. Recent macOS versions may show them anyway.
- A recording stops by itself after 2 minutes.
- A large area full of movement, such as a video, may get fewer frames than you chose. It still plays at the right speed. Such recordings also get large: a smaller area or a lower frame rate helps most.

## Presenting in Microsoft Teams

There are two ways to let the people in your meeting, webinar or online class see your drawings.

### Share your whole screen

This works on Windows and macOS. If you share a single window directly, Teams sends only that window, without anything drawn over it.

### Share one window with its drawings

Windows only. The app makes a live copy of the window, drawings included, for you to share instead:

1. Click **Present a window** on the toolbar, or press **Alt+Shift+P**, and choose the window, for example Chrome.
2. In Teams, share the window called **Presentation window**.
3. Keep working in the real window and draw on it as usual. Press **Alt+Shift+P** again to stop.

![Choosing which window to present: slides and a page of quiz results](docs/images/present-picker.png)

The copy hides right behind the real window and follows it when you move, resize or maximise it. Your audience sees only that window: not your other apps, and not the toolbar. A few things to know:

- **An orange outline shows you what is being shared.** Only you can see it. It moves with the window, so you can put the window wherever you like. Drawings outside the outline are not shared, also on the whiteboard. Change its colour and thickness, or turn it off, in **Settings > Presentation window**.
- **Keep at least part of the real window in view.** Browsers stop updating a page when another window covers it completely, so your audience would see it freeze until you uncover it.
- **Slow computer?** Choose **Light** under Performance on the same page. Choose **Smooth** for videos and animations. On an HDR monitor, very large windows full of movement get fewer pictures per second.
- If you minimise the real window, your audience keeps seeing its last picture until you open it again.
- Menus and pop-ups that open as separate windows may not show, just as when you share a window directly. Your mouse pointer may not show while you draw; the laser pointer does.
- A PowerPoint slide show is a window of its own. Start it first, then choose it.

### Good to know in both cases

- Your audience does not see the toolbar. Recent macOS versions may show it anyway; if so, hide it with **Ctrl+Alt+T** and use shortcuts.
- Videos and slides keep running underneath while you draw. To click or scroll them, press **O** first; your drawings stay.

## Pets

![Five pets playing in a band, with a drum, a guitar, a microphone, a maraca and a horn](docs/images/pets-band.gif)

Small companions for the quiet minutes: a coffee break, people joining a call, or a class working on a question. Click the paw on the toolbar, or press **Alt+Shift+K**, and **drag a pet onto the screen**. It falls to the bottom edge and starts a life of its own.

| The pet box | Near a pet: its care bar |
|---|---|
| <img src="docs/images/pets-box.png" width="440" alt="The pet box: sixteen pixel pets, fourteen treats, twenty toys and twenty-one games and twelve big projects to play together"> | ![The care bar of Mochi the cat, with its needs, its best friend, treats, toys, a trick and Send home](docs/images/pets-care.png) |

- **They have needs and a character.** Food, energy, fun and cuddles run down, and that decides what a pet wants. It naps, reads, digs for treasure, chases butterflies, grows flowers, sings and much more.
- **Play with them.** Stroke a pet by moving the mouse over it, click to poke it, or drag it to carry and throw it. Wiggle the mouse near the ground and they hunt it. Hold a treat out of reach for too long and they sulk.
- **Clear treats and toys** in the pet box takes those away and leaves the pets. **Clear all pets** clears everything; it is also in the tray menu.

### While you are busy

Let them out, walk away, and they keep themselves busy for as long as a break, workshop or lesson takes. They do things alone, play in pairs, and get together for group games. Every few minutes something happens by itself as well: the sun comes out, it rains, night falls and everyone has a sleepover, a present drops from the sky, there are fireworks or a picnic, or a flying saucer turns up. They bring their own lunch.

| A night with a sleepover (sped up) | A picnic |
|---|---|
| ![The sun turns into the moon, five pets fall asleep next to each other, and the sun comes up again](docs/images/pets-night.gif) | ![Favourite treats fall from the sky, and five pets eat them and jump for joy](docs/images/pets-picnic.gif) |

None of this gets in your way: nothing new starts while you draw or play with them. The screen stays on for up to an hour after you last used the mouse or keyboard. That also means the computer does not lock itself in that time, unless your school or workplace has set it to lock anyway. Both can be turned off in **Settings > Pets**.

### Friends

Every pet has its own idea of fun, and every friend takes it differently. The more they play together, the closer they get; the care bar shows who a pet's best friend is.

Some pairs have something special: the cat and the dog argue and make up, the dragon and the fox make fireworks, the penguin and the axolotl slide in figures, the ninja and the robot fight a very serious duel, and the kangaroo and the koala play cricket.

| Floating in a bubble | Flying on a dragon |
|---|---|
| ![An axolotl blows a huge bubble that carries the cat up](docs/images/pets-bubble.gif) | ![A bunny rides on the back of a flying dragon](docs/images/pets-flight.gif) |

### Games for everyone

With three or more, they start group games by themselves. Or choose one under **Play together** in the pet box. Most take less than a minute: a band, a pet tower, a conga line, hide and seek, school, a campfire, a race, jump rope, keeping the ball up, statues, the wave, fireworks or a sleepover. Or something wilder: tug of war, musical chairs, a talent show, a pillow fight, dominoes, a train ride, a trip into space, or one of them turns into a giant.

| Hide and seek | Playing school |
|---|---|
| ![Three pets hide in cardboard boxes while the fox counts and then looks for them](docs/images/pets-hide.gif) | ![The penguin teaches at a small blackboard; one pupil raises a paw and another falls asleep](docs/images/pets-school.gif) |
| **Stories by the campfire** | **Dancing to the radio** |
| ![Five pets around a fire at night, one of them telling a story](docs/images/pets-campfire.gif) | ![Six pets dance around a radio, each in its own style](docs/images/pets-radio.gif) |
| **A giant in a cardboard city** | **A trip into space** |
| ![A giant puppy knocks over cardboard houses, until its friends tickle it and it shrinks](docs/images/pets-giant.gif) | ![Five pets take off in a rocket, float among planets and stars, and come home by umbrella](docs/images/pets-space.gif) |

### Big projects

Some things take longer. Choose one under **Big projects** in the pet box, or wait: now and then they start one by themselves. Each takes three to four minutes and needs three pets or more.

A faint outline shows what it is going to be, and fills in as they carry, lift, hammer and paint each part into place. The care bar of a pet shows how far they are. Pick one up, give it a treat or let another pet in: whoever is free takes the next job, and those who were called away come back to it.

![The giant robot in four steps: the empty hangar with its outline, its bones, half of its armour, and finished with one pet on its head](docs/images/project-steps.png)

| Project | Part by part | And then |
|---|---|---|
| Giant robot | A hangar, the bones, nineteen plates of armour, a shield and a blaster. The crane runs on whoever is in the wheel | It opens its eyes, takes its first steps, flies, fires fireworks and dances with everyone |
| Spaceship | Steel rings lifted by crane and welded, then flaps, windows and black tiles | Three, two, one: it takes off with one of them at the window, and lands on its tail |
| Pyramid | Stone after stone, and the golden top is passed up from paw to paw | Night falls, a door opens, and someone in bandages wants to dance |
| Four seasons | They plant a tree and water it until it is huge, pick its apples and rake up its leaves | A jump into the pile, then snow, a snowman, lights and presents |
| Sea voyage | They build a ship and sail along the line on the map | Dolphins, a storm, a hungry octopus with eight arms, and a treasure |
| Portrait | One sits still, the others sketch and paint square by square, with a short paint fight | They sign with their paws, and the cloth comes off |
| Machine | Dominoes, a marble run, a seesaw, a bell and more, all along the screen. Then somebody sneezes | One push, and everything goes off in a row. Well, nearly |
| Mansion | Footing, twelve rooms brick by brick, a roof with two towers, then all the furniture and a garden | Night falls, everyone moves into a room of their own, and the lights go on |
| Time machine | Coils, rings within rings, a clock and a lever. The first try only gives a bang | Off to the dinosaurs, to the knights and to a city of the future, with something to bring home from each |
| Light vs dark | Two bases, a great four-legged walker and a little fighter. Then robes, helmets, light sabers and blasters | Capture the flag in three rounds, a cable round the walker's legs, a last duel, and they make up |
| Hero quest | They forge their gear, fight slimes in the forest, build a bridge plank by plank and open a chest that bites | A dragon that only has toothache. All pull together, and there is a feast |
| Roller coaster | A station, posts, and the track rail by rail through a loop. A rubber duck goes first, and finds the loose piece | Everybody rides it, there and back, three times |

| A giant robot in a hangar | A spaceship |
|---|---|
| ![Pets put up a hangar, lift the bones of a giant robot with a crane, cover it with armour and dance with it](docs/images/project-robot.gif) | ![Pets stack steel rings with a crane, add flaps, windows and black tiles, and launch the ship, which lands on its tail](docs/images/project-starship.gif) |
| **Light vs dark** | **A hero quest** |
| ![Pets build two bases and a four-legged walker, dress up, duel with light sabers, capture each other's flag, trip the walker with a cable and make up](docs/images/project-sabers.gif) | ![Pets forge their gear, fight slimes, build a bridge, open a chest that bites, and pull the bad tooth of a dragon](docs/images/project-quest.gif) |

| A pyramid | A sea voyage |
|---|---|
| ![Pets carry stone after stone up a growing pyramid, pass the golden top along, and a mummy comes out to dance](docs/images/project-pyramid.gif) | ![Pets build a ship, sail through a storm, make friends with a giant octopus and dig up a treasure](docs/images/project-voyage.gif) |
| **A tree through four seasons** | **A portrait** |
| ![Pets plant a tree, water it, pick its apples, jump in its leaves and hang lights in it](docs/images/project-seasons.gif) | ![Pets paint a big portrait of one of them, square by square, and unveil it](docs/images/project-portrait.gif) |

| A mansion | A time machine |
|---|---|
| ![Pets build a mansion room by room, furnish it, and move in at night while the lights go on](docs/images/project-mansion.gif) | ![Pets build a time machine that first goes bang, then visit dinosaurs, knights and a city of the future](docs/images/project-timemachine.gif) |

**A roller coaster**

![Pets lay a roller coaster rail by rail, a rubber duck tests it, and then they all ride through the loop](docs/images/project-coaster.gif)

**A chain reaction**

![Pets set up dominoes, a marble run and more along the screen, and start it all with one push](docs/images/project-machine.gif)

### Who is who

| Pet | What it does with a friend | How it takes a surprise |
|---|---|---|
| Mochi the cat | Sneaks up and says boo | Pretends nothing happened, and washes |
| Biscuit the dog | Tug of war | Best thing ever! Again! |
| Clover the bunny | Makes a flower crown for them | Jumps with a twist |
| Pip the penguin | Gives rides on its belly | Flaps, and falls over |
| Ziggy the dragon | Takes them flying | Laughs until there is fire |
| Nova the fox | Swaps places by magic | Knew it all along |
| Lulu the axolotl | Floats them in a huge bubble | Blushes, in bubbles |
| Nimbus the lamb | Is a trampoline, or helps them count sheep | Hides in its wool |
| Soda the jelly | Turns into them, and copies every move | Falls apart into a puddle |
| Yume the spirit | Slips inside and moves them like a puppet | Fades away through the floor |
| Pico the robot | Becomes a giant robot with them as the pilot | Error… restarting |
| Kuro the ninja hamster | Makes clones: which one is real? | Gone in a puff of smoke |
| Tilly the kangaroo | Takes them along in her pouch | Boxes with the air |
| Banjo the koala | Hugs them, falls asleep and won't let go | Notices a little later |
| Ruby the redback spider | Spins a swing and pushes them | Applauds with many legs |
| Sir Stache the gentleman | Offers a rose and leads a waltz | Straightens his moustache and tips his hat |

#### The special four

Soda, Yume, Pico and Kuro are no ordinary animals. Soda splits into small jellies and pretends to be other pets. Yume floats, disappears and turns up somewhere else, upside down. Pico flies on rocket boots. Kuro trains with shadow clones, and leaves you with a log when you poke it.

| Soda copies the robot | Yume borrows the dog |
|---|---|
| ![A green jelly turns into a green copy of the robot and copies its moves](docs/images/pets-copy.gif) | ![A spirit slips into the dog and lifts it into the air like a puppet](docs/images/pets-possess.gif) |
| **Pico and its pilot** | **Which one is Kuro?** |
| ![A bunny rides on the head of the robot, which fires its fist](docs/images/pets-mecha.gif) | ![Three ninja hamsters change places, and the lamb has to guess](docs/images/pets-guess.gif) |

#### Four from Australia

- **Tilly** the kangaroo crosses the screen in huge leaps, with a joey in her pouch.
- **Banjo** the koala grows a gum tree, climbs it, eats a few leaves and sleeps until he falls out.
- **Ruby** the redback spider walks on two legs and has six arms to wave with. She climbs a thread and spins a web, or a swing for a friend.
- **Sir Stache** is a gentleman with a top hat, thick glasses and a moustache. He has tea in the afternoon, strolls about with a cane and leads a waltz. Poke him and he says how do you do; when it rains he puts up an umbrella, and to music he tap-dances.

| Travelling by pouch | Cricket, with a sleepy batter |
|---|---|
| ![A cat rides in the pouch of a jumping kangaroo](docs/images/pets-pouch.gif) | ![A kangaroo bowls and a koala bats, once in its sleep](docs/images/pets-cricket.gif) |
| **A swing made of silk** | **Up a gum tree** |
| ![A redback spider in a sports shirt pushes a bunny on a swing](docs/images/pets-swing.gif) | ![A koala climbs a gum tree, falls asleep and drops to the ground](docs/images/pets-gumtree.gif) |
| **Spinning a web** | **Out for a stroll** |
| ![A redback spider in a sports shirt hangs on a thread and spins a web around itself](docs/images/pets-web.gif) | ![A red gentleman walks with a cane, tips his hat to a koala and twirls the cane](docs/images/pets-stroll.gif) |
| **Time for tea** | **May I have this dance?** |
| ![A red gentleman with a top hat, thick glasses and a moustache sips tea at a small table](docs/images/pets-tea.gif) | ![The gentleman offers a bunny a rose, and they waltz around each other](docs/images/pets-waltz.gif) |

### Treats and toys

Click one in the pet box or care bar to give it, or drag it to where you want it.

| | What happens |
|---|---|
| Cookie, fish, carrot, strawberry | Eaten. Every pet has a favourite |
| Hot chili | Fire! They run until it cools down. The dragon loves it |
| Bubble gum | They blow a bubble that carries them off |
| Ice cream | So cold that they freeze in a block of ice |
| Star candy | Power! They glow, and are too fast to see |
| Popcorn | It goes on popping inside, and they pop along |
| Lemon | So sour that they fold up |
| Fizzy drink | Too many bubbles: they shoot through the air like a balloon |
| Giant cake | They grow enormous, and the ground shakes |
| Tiny tea | Small enough to ride on a friend's head |
| Bouncy jelly | They bounce off the walls like rubber |
| Ball | Throw it, and they play with it |
| Firework | Goes up by itself, or when you click it. The cat hides, the dog barks, the dragon answers with fire |
| Balloon | They keep it in the air. Bat it with your mouse, or click it to pop |
| Bubbles | They jump to pop them. You can too, with the mouse |
| Radio | Everyone dances. Click it to turn it off |
| Present | They shake it and guess. Click it to see what is inside |
| Sun | They lie in the sun, some with sunglasses, and flowers come up. Click it for the moon, and most of them fall asleep |
| Rain cloud | Some jump in the puddles, some hold an umbrella, and the cat runs. Click it for thunder. With the sun it makes a rainbow |
| Butterfly | Follows your mouse, and sits down on a nose. Click it for another one |
| Trampoline | They take turns. Drop a pet on it, or click it |
| Flying saucer | Beams them up one by one, and they come back a little different. Click it for the next one |
| Magic holes | In at one, out at the other. Click it, and they fall and fall |
| Pet cannon | They queue up to be fired across the screen. Click it to fire |
| Piñata | They hit it with their eyes shut until the treats fall out. You can click it as well |
| Disco ball | Everyone dances, in sunglasses. Click it to turn gravity off |
| Snow cloud | Snowball fights, and a snowman that comes alive. Click it for an avalanche |
| Skateboard | Tricks, and some falls. Click it for a big jump |
| Magic hat | Swaps their bodies, makes them tiny or huge, and more. Click it for a spell |
| Wind-up duck | Everyone marches behind it. Click it for an egg |
| Giant ball | They run on top of it, or end up flat as a pancake. Click it to kick it |

| Flying saucer | Train with a looping |
|---|---|
| ![A flying saucer beams up a puppy, which comes back wearing antennas](docs/images/pets-ufo.gif) | ![Four pets ride a cardboard train through a looping and into the wall](docs/images/pets-train.gif) |
| **Bubble gum** | **Star candy** |
| ![A dog blows a gum bubble and floats up with it](docs/images/pets-gum.gif) | ![A lamb glows with power and races through the air](docs/images/pets-candy.gif) |

**Sun and rain together make a rainbow**

![Sun and rain together make a rainbow; pets jump in the puddles or hold an umbrella](docs/images/pets-weather.gif)

### Where they live

They use the whole screen. While you [present a window](#share-one-window-with-its-drawings), they stay inside that window, and your audience sees them in the shared picture. The pet box and care bar are hidden from your audience like the toolbar. While you draw, the mouse belongs to your pen: pets come and watch, and chase the laser pointer. They are never in screenshots.

Their size, names and character, and whether your audience can see them, are in **Settings > Pets**.

## All shortcuts

**Any app** shortcuts work wherever you are. **While drawing** shortcuts are active once drawing has started. In the screenshot editor, the keys for tools, colours, thickness, undo, redo and clear work too.

| Action | Any app | While drawing |
|---|---|---|
| Start / stop drawing | Ctrl+Alt+D | |
| Stop drawing | | Esc |
| Use the mouse, and keep the tools ready | | O |
| Clear everything | Ctrl+Alt+C | C |
| Undo | Ctrl+Alt+Z | Ctrl+Z |
| Redo | | Ctrl+Shift+Z |
| Auto-fade on / off | Ctrl+Alt+F | F |
| Hide / show drawings | Ctrl+Alt+V | V |
| Screenshot an area | Alt+Shift+1 | S |
| Screenshot a window | Alt+Shift+2 | |
| Screenshot the whole screen | Alt+Shift+3 | |
| Record an area as a GIF: start / stop | Alt+Shift+4 | |
| Record an area as a video: start / stop | Alt+Shift+5 | |
| Present a window with drawings (Windows) | Alt+Shift+P | |
| Open / close the pet box | Alt+Shift+K | |
| Pen | Ctrl+Alt+P | P |
| Highlighter | Ctrl+Alt+H | H |
| Laser pointer | Ctrl+Alt+Q | Q |
| Arrow | Ctrl+Alt+A | A |
| Line | | L |
| Rectangle | Ctrl+Alt+R | R |
| Ellipse | Ctrl+Alt+E | E |
| Triangle | | G |
| More shapes | | J |
| Text | | T |
| Numbered marker | | N |
| Emoji | | M |
| Add or move a picture | | I |
| Eraser | | X |
| Select, move and change | | D |
| Blur (editor only) | | U |
| Black out (editor only) | | K |
| Thinner / thicker | | [ and ] |
| Colours 1 to 8 | | 1 to 8 |
| Whiteboard | Ctrl+Alt+W | W |
| Blackboard | Ctrl+Alt+B | B |
| Show / hide toolbar | Ctrl+Alt+T | |
| Open settings | | Ctrl+, |

## Settings

Open Settings from the toolbar or the tray / menu-bar icon.

![The Shortcuts page in Settings, listing each action with its keys](docs/images/settings.png)

| Page | What you can change |
|---|---|
| Shortcuts | Click a shortcut and press the new keys. If the keys were in use, you are told what lost them. Keys that another app already uses turn red. |
| Auto-fade | On or off, delay, fade length, waiting until you pause, fading on boards |
| Screenshots | Their shortcuts, choosing a window by clicking it or from a list, automatic copying, framing every screenshot, the folder to save in, whether **Save as** remembers its last folder, the frame rate of GIFs and videos, recording the sound of the computer and your microphone, and your Imgur Client ID |
| Pens and colours | Fitting the highlighter to text, the styles of numbered markers and arrows, and the 8 colours |
| Display | Which buttons both toolbars have, and in what order |
| Toolbar | Show, shrink, size, transparency, layout, and hiding it from screen shares |
| Presentation window (Windows) | Its shortcut, the outline's colour and thickness, and how smooth the picture is |
| Pets | Their size, names and character, what happens by itself, keeping the screen on, thoughts, the care bar, and whether your audience sees them |
| General | Running at startup, and clearing when you stop drawing |
| Changelog | What is new in each version, from the newest to the first |
| About me | Who makes the app, and how to support it |

| Screenshots | Auto-fade |
|---|---|
| ![Screenshots page: shortcuts for area, window, whole screen and recording a GIF or a video, then those of the editor](docs/images/settings-screenshots.png) | ![Auto-fade page: switch, delay, fade length and waiting until you pause](docs/images/settings-fade.png) |
| **Pens and colours** | **Toolbar** |
| ![Pens and colours page: text-fitting highlighter switch, marker styles and eight colours](docs/images/settings-colours.png) | ![Toolbar page: show, shrink, size, transparency, layout and hiding it from your audience](docs/images/settings-toolbar.png) |
| **Presentation window** | **General** |
| ![Presentation window page: start button, shortcut, and an outline with preview, colour and thickness](docs/images/settings-presenting.png) | ![General page: running at startup, clearing drawings, and help for Microsoft Teams](docs/images/settings-general.png) |
| **About me** | **Display** |
| ![About me page: a greeting from Tom Huynh with Ko-fi and GitHub buttons](docs/images/settings-about.png) | ![Display page: both toolbars, with three buttons hidden from the floating one](docs/images/settings-display.png) |
| **Pets** | |
| ![Pets page: shortcuts, a preview, size, names and character](docs/images/settings-pets.png) | ![Pets page, further down: things happen by themselves, keep the screen on, the care bar, thoughts and who sees them](docs/images/settings-pets-alone.png) |
| **Changelog** | |
| ![Changelog page: what is new and better in version 1.21.1, with older versions below](docs/images/settings-changelog.png) | |

## Light on your computer

The app is made to wait in the background all day.

- **Nothing runs while you are not using it.** The pets, the screenshot editor, the recorder, the presentation window and Settings are only loaded when you open them.
- **Closing gives memory back.** A few seconds after you close something big, or clear the pets, the app returns the graphics memory it used. With every pet and a pile of toys out, it goes back to about where it was before.
- **An empty screen costs less** (Windows). With nothing drawn, the see-through layer that you draw on goes to sleep. It wakes up in about a hundredth of a second when you pick a tool.
- **HDR screenshots** (Windows) need a helper that uses a lot of memory. It stops ten seconds after the last picture.

On a 5120 x 1440 monitor, the waiting app went from about 307 MB in total to 212 MB. On a smaller screen it needs less, and saves less.

## Development

Built with [Electron](https://www.electronjs.org), plus [Koffi](https://koffi.dev) to follow other windows and capture HDR monitors on Windows. Emoji names come from [emojilib](https://github.com/muan/emojilib) and [unicode-emoji-json](https://github.com/muan/unicode-emoji-json). Needs [Node.js](https://nodejs.org) 22.12 or later.

```sh
npm install
npm start                  # run it
npm test                   # logic tests
npm run test:app           # drive the real app, a few minutes (or test:drawing / test:changing / test:screenshots / test:recording / test:video / test:hdr / test:pets)
npm run icons              # redraw the icons
npm run dist:win           # Windows installer and portable app, in dist/
npm run dist:mac           # macOS .dmg, in dist/ (must be run on a Mac)
```

`test:hdr` needs a monitor with HDR turned on. There, set `NO_HDR=1` to run the other app tests the way they work without HDR.

The app tests open windows on your screen but ignore your mouse, `test:video` plays a very soft tone and has a stand-in for the microphone, and use throwaway settings and a stand-in clipboard.

No Mac to build on? Run the **Build** workflow from the [Actions tab](https://github.com/TomHuynhSG/ultimate-screen-annotator/actions). It produces both versions as downloads.

| Folder | Contents |
|---|---|
| `src/main` | Windows, system-wide shortcuts, tray, saved settings, screen capture (`hdr.js` and `hdr-worker.js` for HDR monitors), giving memory back (`memory.js`) |
| `src/overlay` | The drawing engine, also used by the editor: `surface.js` (input and rendering), `scene.js` (history, fading, geometry), `draw.js` (shapes, blur), `textline.js` (finding lines of text), `textbox.js` (typing), `selection.js` and `grips.js` (the selected drawing, its handles and its bar). `pictures.js` is for pictures on the screen |
| `src/editor` | The screenshot editor |
| `src/gif` | Recording: the recording bar and the result, for GIFs and videos, and the worker that takes the pictures of a GIF. `src/shared/gif.js` writes the file |
| `src/video` | The worker that records a video: pictures and sound, packed by the system. `mix.js` puts the microphone and the sound of the computer together. `src/shared/mp4.js` writes the file |
| `src/emoji` | The list of emoji while drawing on the screen. `src/shared/emoji-panel.js` is the list itself, also used by the editor |
| `src/shapes` | The library of shapes while drawing on the screen. `src/shared/shapes.js` has the shapes, and `src/shared/shape-panel.js` the list |
| `src/picker` | Choosing an area or a window |
| `src/pets` | The pets: `world.js` (gravity and the user's hand), `mind.js` (what they want and do), `agenda.js` (what happens by itself), `friends.js` (games for two), `parties.js`, `games.js` and `group.js` (games for all), `specials.js` and `locals.js` (what only the special four and the Australians can do), `projects` (the big projects: `site.js` runs the work, the others say what is built), `toys.js`, `outdoors.js` and `playthings.js`, `body.js` (smooth movement), `sprite.js`, `creatures.js`, `australians.js`, `shapes.js` and `props.js` (the pixel art), and their windows |
| `src/toolbar`, `src/settings` | The toolbar and the settings window |
| `src/shared` | Actions and default shortcuts, settings rules, icons |

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/TomHuynhSG/ultimate-screen-annotator/issues). For a bug, please include your operating system, the number of monitors, their scaling and whether HDR is on, and what you did.

For a pull request, run `npm test` and `npm run test:app` first. To add a command, start in `src/shared/actions.js`: shortcuts and the settings page pick it up from there. For a new version, describe it in `src/shared/changelog.js`.

## Licence

[MIT](LICENSE)

## Support this project

Ultimate Screen Annotator is free and open source. If it helps you present, teach or explain things, you can buy me a coffee:

[![Support me on Ko-fi](https://img.shields.io/badge/Buy%20me%20a%20coffee-Ko--fi-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white)](https://ko-fi.com/tomhuynh)

## Author

**Tom Huynh** ([@TomHuynhSG](https://github.com/TomHuynhSG))

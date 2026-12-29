---
id: design.motion
title: Animate elements as visitors scroll or point
summary: Fade or lift content in, move it with the scroll, drift a background, smooth hover changes and respect reduced motion.
aliases:
  - animation
  - fade in on scroll
  - scroll effects
  - parallax
  - transition
  - easing
  - animation not working
---

Studio has three kinds of motion: an entrance that plays once, a movement that follows the scroll, and a smooth change between two looks, such as on hover.
None needs code.

## Make a section fade or lift in when it appears {#entrance}

1. Select a section or container on the page and open **Advanced** in the **Inspector**. While you [edit a component everywhere](help:design.motion#motion-in-design), it is in a section of its own.
2. Set **Motion** to **Enter once**. A placed component, the header and footer and collection layouts have no **Motion** choice, so go straight to **Entrance**.
3. Choose the **Entrance**:
   - **Fade**: appears gradually.
   - **Lift**: fades in while it travels a short way into place.
   - **Subtle scale**: fades in while it grows slightly.
4. Choose **Replay** to see it on the canvas.

It plays the first time the element scrolls into view, and once only.

- **Direction**, for a lift: **From below** or **From above**.
- **Delay (steps)**: waits up to 3 short steps, so parts of a section can arrive one after another.

**Follow** uses what the component’s design or your site’s motion style chooses, and names it. Choose **None** to turn that off here. The style and speed for the whole site are under
**Motion** in [site styles](help:styles.site-styles).

## Animate parts of a component’s design {#motion-in-design}

After you choose **Edit everywhere…** on a visual component of your own, the motion settings aren’t in **Advanced**. They have a closed section of their own in the **Inspector**:

- **Motion**: for a container in the design. Open it and choose **None**, **Enter once** or **On scroll**.
- **Entrance**: for a heading, a picture, a list or another component placed in the design.

The choices work as they do on a page, and every placement of the component gets them. The design’s outermost container can have an entrance but no scroll motion. A placement can still choose
its own **Entrance**, or **None**, in its **Advanced** section on the page.

## Animate the words or lines of a heading {#heading-entrance}

Select a plain-text heading, open **Advanced** (or **Entrance** in [a component’s design](help:design.motion#motion-in-design)) and set **Entrance**:

- **Words**: the words rise in one after another.
- **Lines**: each line rises out of its own place, one after another.

**Delay (steps)** makes the whole heading wait up to 3 short steps before it starts.

If the lines can’t be separated without changing how the heading wraps, its words come in instead. A heading that can’t be split at all fades in whole.
Paragraphs and rich text don’t have this setting. Put them in a container and give that an entrance.
A heading that is a part of a theme section, or of another placed component, doesn’t have it either. Give the [whole section an entrance](help:design.motion#entrance) instead.

## Reveal a picture as it scrolls into view {#image-entrance}

Select the picture, open **Advanced** (or **Entrance** in [a component’s design](help:design.motion#motion-in-design)) and set **Entrance**:

- **Settle in**: fades in while it eases to its size inside its frame.
- **Reveal**: uncovers from one edge while the frame stays still. **Reveal from** chooses **Bottom**, **Top**, **Left** or **Right**. **Settle in as it uncovers** also eases the picture from slightly larger.

**Delay (steps)** makes it wait. A picture already on screen when the page opens shows at once, so visitors don’t wait for your main photo.

A picture that is a part of a theme section, or of another placed component, doesn’t have this setting. Give the [whole section an entrance](help:design.motion#entrance) instead.

## Bring in the cards of a list one after another {#stagger}

Staggering is part of a component’s design, so this works in a visual component of your own. Most theme sections are code and can’t be changed this way: see [ways to change a theme section](help:components.theme-sections#which-way). Choose **Edit everywhere…** on the component, select the list and open **Entrance**. Turn on **Stagger item entrances**. Then select the item inside the list and
give it an entrance, because the list has nothing to stagger without one.

Cards that come into view together start one after another. It changes every placement of the component.

For a few separate containers on one page, give each an entrance with a different **Delay (steps)** instead.

## Move a container with the scroll {#scroll-motion}

Unlike an entrance, scroll motion follows the page both ways: it goes back as the visitor scrolls up.

1. Select a container, open **Advanced** (or **Motion** in [a component’s design](help:design.motion#motion-in-design)) and set **Motion** to **On scroll**.
2. Choose the **Effect**:
   - **Rise**: comes up into place.
   - **Fade**: goes from transparent to solid.
   - **Scale**: grows from 92% to full size.
   - **Slide left** and **Slide right**: slides that way into place. The direction swaps on right-to-left pages.
3. For a rise or slide, set **Distance** from 1 to 64 pixels.
4. Set **Entry range**. 0% is when its top edge first shows at the bottom of the screen, and 100% is when all of it is in view. **Start** and **End** say which part of that it moves over, and **Start** has to be lower than **End**.

Under **Preview at**, choose **Start**, **Midpoint** or **End** to scroll **Preview** to that point. These buttons are missing for a container in a list, in a component’s slot or in a component’s design.

A container enters once or moves with the scroll, never both. Changing **Motion** swaps them, and going back restores your last choice while the project stays open.

## Find out why scroll motion doesn’t play {#scroll-problems}

- **Slides** work only on a container reached from the top level of the page through other containers. In a list, a slot or a component’s design you can use **Rise**, **Fade** or **Scale**.
- A slide holds still at every size if it, or a container around it, has **Position** set to **Absolute** or **Fixed** at any size.
- The shared header and footer, collection layouts and the outermost container of a component have no scroll motion.
- In something that scrolls sideways, such as a carousel, it holds still.
- Older browsers without scroll-driven animations show the container in its resting place.
- An element near the end of a short page may never scroll far enough to finish. Lower **End**.
- It has an entrance as well, which wins. Choose **Remove scroll motion**, or set **Motion** to **On scroll**.

If **Scroll motion** says a setting **doesn’t play here**, it was kept when the container moved. Choose **Remove** beside it, or move the container back.

If the **Motion** choices are off because a change is waiting, it was made while the AI was working. Save it or put it aside, and they come back.

## What the messages under Preview at mean {#preview-messages}

After you choose **Start**, **Midpoint** or **End** under **Preview at**, a line says where the container is at that point of its scroll motion. **Preview** outlines the container where it is now. If it still has to move or grow, a dashed outline shows where it comes to rest. These marks go when you scroll the page. The line can also say why the point can’t be shown:

- **The page can’t scroll far enough**: the container is near the end of the page. The line describes the nearest point it reaches. Lower **End** if the motion should finish there.
- **It holds still while part of it has the keyboard focus**: click elsewhere on the page and try again.
- **It holds still while the canvas shows reduced motion**: turn off **Reduced motion** in the **Zoom** menu, or in your computer’s own settings if it is set there.
- **The page didn’t stay at its** start, midpoint or end: the page snaps its scroll or moved on by itself, so that point can’t be held.
- **Its scroll motion isn’t showing in the canvas**: check that it isn’t hidden at this size, then see [why scroll motion doesn’t play](help:design.motion#scroll-problems).

## Drift a picture behind its frame with parallax {#parallax}

Set **Parallax**, in the **Transform and motion** group of **Style**, to **Subtle** or **Standard**. The picture moves a little inside its frame as the page scrolls past, and the frame stays put. It is drawn
slightly larger so no edge shows. **None** turns off parallax set by a design.

It works on:

- a picture cropped to a frame, so give it an **Aspect ratio** and set **Image fit** to **Cover**
- a container with a background picture that fills it. The picture must be the bottom layer, with only colors and gradients above it.

A background picture stays still unless all of these are true:

- **Fill** is **Fill the box (crop)** and **Repeat** is **Once**.
- **Scrolling** is **Moves with the page**.
- No layer has a changed **Placed in** or **Cut to**.
- The container’s **Background clip** is **Whole box**, which is where it starts.

It also stays still in print, for visitors who reduce motion and in older browsers without scroll-driven animations.

## Smooth a hover change instead of a sudden jump {#transitions}

1. Select the element, open **Style** and set **State** to **Default**. **Animate changes** isn’t offered in the other states.
2. In **Transform and motion**, find **Animate changes** and choose **Add a transition**. The first one covers **Everything**.
3. Set its **Duration**. Between 150 and 300 milliseconds feels quick without being abrupt.

Each of up to 12 transitions has:

- **Property**: what it animates. **Colors**, **Shift, scale and rotate** and **Colors, shadow, movement, opacity and filter** cover several settings at once. You can also search for one, such as **Shadow** or **Corner radius**.
- **Duration**: in `ms` or `s`, up to 60 seconds. It starts at 200 ms.
- **Delay**: how long it waits. A negative delay starts partway through.
- **Easing**: how it speeds up and slows down.

Drag to reorder them, or use their buttons to hide or remove one. **Showing the preset as a list** or **Showing the list from elsewhere** means the transitions come from a component’s design, another size or an older setting, and your first change
makes a separate list here. Some of those also show their own **Duration**, up to 3000 milliseconds, and **Easing** rows.

Nothing animates until another state has a different look. See [hover and focus styles](help:design.states-and-visibility#states).

## Choose or draw an easing curve {#easing}

Open **Easing** and pick a curve. The groups are:

- **Default**: goes back to the standard curve or the one set elsewhere, and holds three general ones.
- **Ease in**: starts slowly. Suits something leaving.
- **Ease out**: starts fast and settles. Suits most hover effects.
- **Spring**: swings into place.
- **Ease in and out**: slow at both ends.

Point at a drawing for its name, and see [what each curve does](help:design.motion#easing-curves).

Drag the two points on the graph for your own curve, or move them with the arrow keys, in bigger steps with Shift. Escape cancels a drag. The graph runs from left to right in time. A point above the top line
can make the movement go past its end. Under it, a dot runs at the current duration. Use the play and pause button to stop it. It starts paused if your computer asks for reduced motion.

You can type `cubic-bezier(0.33, 1, 0.68, 1)` or `spring(0.3, 17)` in the field. In a curve, the first and third numbers are times from 0 to 1. The second and fourth are progress, from -5 to 5.

## Tune a spring so it bounces more or less {#spring}

Choose **Snappy spring** or **Bouncy spring** in **Easing**, then adjust:

- **Damping**, from 0.1 to 2: lower bounces more. At 1 and above it doesn’t bounce, and higher values arrive more slowly.
- **Frequency**, from 4 to 40: higher is quicker.

A spring has to come to rest within the duration. If yours is still moving at the end, Studio says **Not saved.** and keeps the last one that worked. With **Damping** under 1, raise **Damping** or **Frequency**. With **Damping** at 1 or more,
raise **Frequency** or lower **Damping**.

Typed as text, a spring is `spring(damping, frequency)`. **Snappy spring** is about `spring(0.75, 14)` and **Bouncy spring** about `spring(0.3, 17)`.

## What each easing curve does {#easing-curves}

Cubic, Quart and Expo are three strengths of the same shape: Cubic is gentle, Quart is stronger and Expo is the most dramatic.

- **Ease**: a quick start and a soft finish. The browser’s standard.
- **Linear**: the same speed throughout. Suits fades and endless movement, and looks mechanical on anything that travels.
- **Smooth**: starts quickly and settles gently. The ready-made hover effects use it.
- **Ease in**: a slight slow start, then faster until it stops.
- **Cubic in**, **Quart in** and **Expo in**: a slower and slower start before a rush at the end.
- **Back in**: pulls back a little first, then goes.
- **Ease out**: a slight slowdown at the end.
- **Cubic out**, **Quart out** and **Expo out**: a faster and faster start before a long, soft finish.
- **Overshoot**: goes slightly past the end, then comes back.
- **Snappy spring**: arrives fast and passes the end by very little.
- **Bouncy spring**: swings past the end several times before it rests.
- **Ease in and out**: slow at both ends, faster in the middle.
- **Cubic in and out**, **Quart in and out** and **Expo in and out**: the same with a sharper rush in the middle.
- **Back in and out**: pulls back first, and goes past the end before it settles.

Curves that go past the end suit movement and size. On a color or opacity the extra has nowhere to go and is mostly lost.

## Check your site for visitors who reduce motion {#reduced-motion}

Some people feel ill from moving pages and ask their device to reduce motion. Studio respects that on the published site without any setting:

- Entrances don’t play and the content is there from the start.
- Scroll motion and parallax hold still.
- Hover changes happen at once, and shifts, scales and turns on hover don’t apply.

To see it, open **Zoom** on the toolbar and choose **Reduced motion**. It changes only your view and isn’t saved. **Replay** is off while it is on. If nothing moves on your canvas when it is
off, your own computer may be set to reduce motion.

Entrances also show their content at once when JavaScript is off or the page is printed, so nothing stays hidden.

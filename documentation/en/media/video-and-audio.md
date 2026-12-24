---
id: media.video-and-audio
title: Add galleries, videos and audio players
summary: Show several pictures, embed a YouTube or Vimeo video, play your own clips, or add a podcast or song.
aliases:
  - photo gallery
  - slideshow
  - image slider
  - lightbox
  - YouTube
  - Vimeo
  - podcast player
  - music player
  - autoplay video
---

The sections described here come with the Foundation theme. Other themes may name them differently or have other options.

## Make a photo gallery {#gallery}

1. Open **Insert** and add a **Gallery**.
2. In the **Inspector**, open **Content** and choose **Choose images…**.
3. Select pictures in the order you want them. You can also import files, drop them there or search stock photos, except as a guest in a live session. Pictures you import here stay in **Assets**, even if you cancel or the gallery is full. A picture with a missing file can't be chosen until you repair it.
4. Choose the **Add** button.

A gallery holds up to 24 images. The number still free shows beside the button.

A new gallery is empty. If a gallery still holds sample rows without pictures, the list offers a switch such as **Replace the 6 sample images**. Turn it on to put your pictures in place of the samples, or off to add yours after them.

Select a picture in the gallery's list to set its **Image**, alt text, **Caption** and **When clicked**:

- **Nothing**: the picture isn't clickable.
- **Show full image**: opens it full size, with buttons for the next and previous pictures. New pictures start with this.
- **Follow link**: goes to the page or address you choose under **Link**.

While the [design is locked](help:together.content-mode#blocked) you can swap a picture and edit its caption, but not add, remove or reorder pictures, or change **When clicked**.

If a picture is cropped in the wrong place, choose **Set image focus** on it. This moves the focus for that picture only. See [keeping faces in view](help:media.edit-images#focus).

**Image entrance** can be **None** or **Settle in**, which fades each picture in as visitors scroll to it. Pictures already on screen when the page opens don't fade.

## Reorder gallery pictures {#order}

Under **Content** in the **Inspector**, the pictures appear in order with numbers. Drag one to a new place. With the keyboard, move to a picture and press Option with an arrow key (Alt with an arrow key on Windows and Linux).

While you are choosing new pictures, the chosen ones appear after those already there. You can move them earlier or later, or leave one out, before you add them.

If a picture says its file is missing, [repair it in Assets](help:media.assets#missing) or leave it out.

## Show pictures in a carousel or slideshow {#carousel}

Add a **Carousel** from **Insert** when you want a row that scrolls sideways. Visitors swipe or use the previous and next buttons. It doesn't move by itself.

Under **Content**, choose images as for a gallery, up to 24 slides. Each slide can have a **Caption** and a **Link**, for example to a case study. Under **Design**, **Layout** sets how many slides a desktop shows: **Three at a time**, **Two at a time** or **One at a time**. Phones show one with the edge of the next.

Use a gallery when visitors should see everything at once. Pictures late in a carousel are often missed.

## Embed a YouTube or Vimeo video {#youtube}

1. Open **Insert** and add a **Video** section. To put a video inside a column or card, use **Compact video**.
2. In the **Inspector**, open **Content**. Under **Video**, choose **An address on the web**.
3. Paste the address of one video, such as `https://www.youtube.com/watch?v=…` or `https://vimeo.com/…`.
4. Fill in **Video title** so screen readers can say what it is.

You can't change the video while the [design is locked](help:together.content-mode#blocked).

Shorts and unlisted Vimeo links work. A start time in the address is kept. A playlist or channel address doesn't work.

The player loads only when a visitor presses Play. Until then the page contacts neither YouTube nor Vimeo, which keeps it faster and more private. YouTube videos use its youtube-nocookie.com player. The video doesn't play in Edit, so open Preview to try it.

## Play your own video file {#video-file}

Add the MP4 or WebM file to **Assets**, up to 25 MB. In a **Video** section, choose it under **Video**, or choose **Import a video…** to add and use it in one step. You can also paste the `https://` address of an MP4 or WebM file, or choose **From a media host…** if you have [connected one](help:media.hosts).

**File playback** sets how it plays:

- **With controls**: visitors start it and use the browser's own controls.
- **Muted loop**: plays silently on repeat by itself, with a button to pause it. Visitors who ask their device for less motion have to press play.

You can't change the video or this setting while the [design is locked](help:together.content-mode#blocked).

The setting appears once you have chosen a video file. YouTube and Vimeo videos use their own player, so it isn't shown for them.

Long videos are better on YouTube, Vimeo or a media host. Your own file is sent to each visitor at one size and isn't adjusted for slow connections.

## Set a video's cover image {#poster}

Choose a picture under **Poster** in the video's **Content**. It shows behind the Play button of a YouTube or Vimeo video, and in the frame of a video file until it starts. The poster needs no alt text, because the video title names it.

Without a poster, a YouTube or Vimeo video shows a dark frame with a Play button, the title and a note saying where the player loads from. Studio doesn't fetch the thumbnail from YouTube, because that would contact YouTube before the visitor presses Play.

## Use a video as a background {#background-video}

Studio has no setting for a video behind a whole section. Section [backgrounds](help:design.backgrounds) can be colors, gradients and pictures.

For a similar effect, add a **Video** section or a **Compact video** with a short clip and set **File playback** to **Muted loop**. Keep it to a few seconds and a small file, since it plays for every visitor who opens the page.

## Add captions or a transcript {#captions}

For YouTube and Vimeo videos, add captions on the host. Visitors turn them on with the CC button in its player.

Studio's own video player has no setting for a caption file. If a clip has speech, burn the captions into the video before you add it, host it on YouTube or Vimeo, or put a transcript in a text section below.

Audio players have a **Transcript** field. Visitors open it with a button under the player. You can change the button's words in **Transcript button**. The **Caption** field of a **Compact video** is a line of text shown with the video, not spoken-word captions.

## Add a podcast or music player {#audio}

1. Open **Insert** and add an **Audio player**. For a column or card, use **Compact audio**.
2. Under **Recording**, choose a file from Assets, choose **Import recording…**, or choose **Web address…** and paste the `https://` address of one. If you have connected a [media host](help:media.hosts#use), you can also choose **From a media host…**.
3. Fill in **Title** and **Artist or subtitle**, and replace the sample text.

**Offer a download** adds a link that saves the recording. It is off at first, and works only for a recording in Assets. **Download link** changes its words. You can't change the recording or this switch while the [design is locked](help:together.content-mode#blocked).

The player loads only the recording's length until a visitor presses Play. Each player holds one recording. For a playlist, add several players, or [embed a Spotify, Bandcamp or Apple Podcasts player](help:media.maps-and-embeds#embed).

## Fix a video or recording that doesn't show {#problems}

- Visitors see a heading but no video: the **Video** section has no video yet, or its address isn't one Studio can play. The **Inspector** says which. A **Compact video** shows nothing at all, not even its caption.
- Visitors see a title but no audio player: no recording is chosen, or its address isn't one Studio can play. Check **Recording**.
- The address isn't accepted: paste the page address of one video. For a file, the address must start with `https://` and end in `.mp4` or `.webm`.
- A video from Assets is missing: choose another, or [locate the file](help:media.assets#missing).
- Nothing plays in Edit: this is expected. Use Preview.
- YouTube says the video is unavailable: check on YouTube that the owner allows it to be embedded.
- A muted loop doesn't start: your device may be set to reduce motion.

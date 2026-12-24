---
id: components.share
title: Save, share and move components between projects
summary: Keep components in your personal library, export and import component files, and copy a component into another project.
aliases:
  - personal library
  - export component
  - import component
  - reuse a section on another website
  - share a component with someone
  - socomponent.json
---

## Save a component to use in every project {#library}

In the **Components** tab, open the menu of one of your own components and choose **Save to personal library**. It is then listed under **Saved across projects** in every project on this computer.

To use it, open another project, point at its card in that group, and choose **Insert**. Studio brings in the component with its styles, its pictures and any components it uses. If that includes code, you need Developer mode, and you are asked to confirm that you trust it. From then on it is that project's own copy: changes in one project don't reach the other.

The library holds a copy of the component as it was when you saved it. The header, the footer and theme components can't be saved. Make your own version of a theme component first.

You can also save from a placement's menu on the page, in **Layers** or in the **Inspector**. For a code component, those menus offer it only in Developer mode.

## Update, rename or remove a saved component {#manage-library}

Open the card's menu under **Saved across projects**:

- **Update in library**: replaces the saved copy with this project's current version. Offered in the project it came from, and for a code component only in Developer mode. A name you gave it in the library stays.
- **Rename…**: changes its name in the library, up to 60 characters.
- **Export component…**: writes it to a file.
- **Remove from personal library**: takes it out. Projects that use it keep their copies, and the notice offers Undo.

To change a saved component, insert it in a project, edit it there and save it again. Projects that already have it aren't updated.

If you are told that it was saved again since it was listed, another window changed it. Look at the list again and repeat your choice.

## Export a component to a file {#export}

Open the component's menu in the **Components** tab and choose **Export component…**. Choose a place outside the project folder. The file's name ends in `.socomponent.json`, and it holds the component, the components it uses, their styles and their pictures.

Some things stay behind:

- Links to this site's own pages, entries, collections and documents. Another site doesn't have them, so they are left out, and the notice says how many.
- Fonts. Send the font files too, and add them in **Assets** in the other project.

Only your own components can be exported. For a theme component, export a copy of it.

## Why can't this component be exported? {#export-refused}

The message names what stops it. Fix that and export again:

- **It plays a video or recording from Assets**: a file can carry pictures only. Give the video or recording a web address, or leave it out of the design.
- **A required link goes to this site's own page or document**: give it a web address, or [make it optional](help:components.properties#required).
- **It shows a picture that is no longer in Assets**, or uses a site style that is gone: choose another.
- **It uses a picture as an icon, and the picture isn't an SVG**: choose an SVG or a built-in icon.
- **Its code shows a picture by its address in this site**: give the component an image property for it.
- **It is part of the shared header or footer**: these stay with their site.

A file can hold up to:

- 60 components, counting those it uses.
- 100 pictures, up to 25 MB each and 40 MB together.
- 400 site styles.
- 100 helper files of code, up to 4 MB together.
- 64 MB in all.

Saving to your personal library and pasting into another project carry a component the same way, so the same limits apply.

## Import a component file {#import}

In the **Components** tab, choose **Import component** and pick the `.socomponent.json` file. The component is added to **Your components**, and the notice offers Undo.

If the project has another version of the same visual component, you are asked:

- **Update existing component**: brings the new version in everywhere it is used. Placements keep their content wherever the new version still takes it.
- **Import as a separate copy**: leaves the one you have and adds the other beside it.

A code component is always added as a separate copy. So is one that places a contact form, in either version, because only your project decides where its messages go.

If the project already has exactly the same component, nothing is added.

A file that includes code needs Developer mode, and asks before it goes in. That code runs on your computer whenever the site is previewed or built, so import it only from someone you trust.

If the file is refused as incomplete or damaged, get it again. If its code needs a package this project doesn't have, add the package under **Packages** in Project health, then import again. An import that would give the site more than 200 styles of its own is refused too: remove some in **Site styles** first. Import is unavailable while the project is read-only, and waits while the AI is making changes.

## Copy a component into another project {#other-project}

1. In the **Components** tab, choose the card and press Cmd+C (Ctrl+C on Windows and Linux).
2. Open the other project.
3. Select where it should go and press Cmd+V (Ctrl+V on Windows and Linux).

The component arrives with what it uses, its styles and its pictures, as one change that Undo takes back. If that project has the identical component, it is placed again rather than added twice. If it has a changed one with the same name, the new one is kept beside it with a number, such as "Pricing card 2".

If the component brings code, you need Developer mode and are asked to confirm, as with a file. Nothing is pasted if:

- the component shows entries from a collection that the project doesn't have.
- the project is read-only, or the AI is making changes.
- it is a theme component and the project doesn't use that theme, or its copy there was changed outside the theme.

Links to pages or documents of the first site are left out. The notice you see after copying says if a component can't leave this project, and why.

This works for a copied component. A section copied from a page can be pasted only in the project it came from, while it stays open. To move one, [make it a component](help:components.create#from-page) first.

## Will an imported component match my site's colors? {#styles}

It uses your site's own styles wherever both have the same ones, such as the brand color of a shared theme. It then follows your palette. Styles only the other site had come along as extra site styles, so that the component looks as it did.

After importing, open **Site styles** and check for added colors or text styles. Change their values to fit, or restyle a visual component with **Edit everywhere** to use your own. If a font is missing, a notice names it. Add its files in **Assets**. See [site styles](help:styles.site-styles).

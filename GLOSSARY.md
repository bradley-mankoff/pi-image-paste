# Glossary

This fork is pi-image-paste, the pi extension that turns a pasted image path into an image attachment. The fork continues the original pi-image-paste 1.0.0 by tuanhung303, whose GitHub repository no longer exists. The repository README names the original maintainer.

## Placeholder

A placeholder is the text `[#image N]` that replaces a pasted image path in the editor at once. On submit, the extension attaches the picture the placeholder names to the transformed input.

## Submitted preview

The submitted preview is the drawing in the pane that shows the attached line and the image for a submitted paste. The configured style draws it raw, with every image visible, or collapsible, behind a summary line.

## Transcript-only preview entry

A transcript-only preview entry is the submitted preview stored as a pi custom entry. Pi renders custom entries in the chat transcript and does not put custom entries into the context the model reads. A transcript-only preview entry therefore stays visible to the person and never reaches the model.

## Idle path and busy path

The idle path is a submitted paste while the agent is idle. The busy path is a submitted paste while the agent is busy. Version 1.0.0 sends the submitted preview as a custom message on both paths, and custom messages do enter the context the model reads. Version 1.0.1 writes a transcript-only preview entry on both paths instead.

## Shrinking

Shrinking is the optimization step that compresses a pasted picture and resizes it toward the configured size limits at ingest time. The submit step awaits any shrinking that is still running and then attaches the shrunken picture.

## Hammerspoon Cmd+V path

The Hammerspoon Cmd+V path is the route a clipboard paste takes on a Mac: a Hammerspoon module saves the clipboard picture to a stable path under `/tmp/clip2path` and reissues Cmd+V, because a terminal Cmd+V delivers text only. The extension then treats that path like any other pasted image path. This fork does not change that module.

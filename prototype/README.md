# Football King — 3D Renderer Prototype

This is an isolated WebGL preview. It does not replace or modify the playable game in `app/src/main/assets/index.html`.

## Open the preview

Open `three-d-renderer.html` in a modern browser with WebGL enabled.

- Drag to rotate the camera.
- Use the mouse wheel to zoom; on touch devices drag vertically to adjust distance.
- The prototype uses built-in WebGL only and has no external runtime dependencies.

## Current scope

- Perspective football pitch and simple stadium stands.
- Basic blue and red 3D piece meshes.
- Directional diffuse lighting and camera interaction.

## Important limitations

This is a visual/technical prototype, not a finished game renderer. It does not yet include the complete 14-piece rules board, physically based materials, detailed crowd, animated match actions, or Android device performance certification. Those should be added only after visual and device testing.

The Android APK workflow still builds the main application; the preview HTML is validated separately for JavaScript syntax.

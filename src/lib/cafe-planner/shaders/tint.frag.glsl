// Goes after the conversion to sRGB, which is what the colors were measured in
gl_FragColor.rgb = mix(
  gl_FragColor.rgb,
  gl_FragColor.rgb * tintScale + tintOffset,
  vHighlight * tintStrength
);

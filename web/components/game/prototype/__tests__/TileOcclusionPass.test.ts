import { expect, it, vi } from 'vitest';
import { DepthTexture, PerspectiveCamera, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { TileOcclusionPass } from '../TileOcclusionPass';

it('samples matching depth and colour after swapping buffers and resizing the camera', () => {
  const renderer = {
    getPixelRatio: () => 1,
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  } as unknown as WebGLRenderer;
  const camera = new PerspectiveCamera(38, 1, 0.1, 120);
  const target = new WebGLRenderTarget(32, 32, {
    samples: 4,
    depthTexture: new DepthTexture(32, 32),
  });
  const composer = new EffectComposer(renderer, target);
  const pass = new TileOcclusionPass(camera);
  composer.addPass(pass);

  const firstDepth = composer.readBuffer.depthTexture;
  pass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
  expect(pass.uniforms.tDepth.value).toBe(firstDepth);

  composer.swapBuffers();
  composer.setSize(64, 32);
  camera.aspect = 2;
  camera.updateProjectionMatrix();
  pass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
  expect(pass.uniforms.tDepth.value).not.toBe(firstDepth);
  expect(pass.uniforms.tDepth.value).toBe(composer.readBuffer.depthTexture);
  expect(pass.uniforms.tDiffuse.value).toBe(composer.readBuffer.texture);
  expect(pass.uniforms.inverseProjection.value).toBe(camera.projectionMatrixInverse);

  pass.dispose();
  composer.dispose();
});

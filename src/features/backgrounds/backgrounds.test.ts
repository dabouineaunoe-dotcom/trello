import { describe, expect, it } from 'vitest';
import { cappedDpr, createFrameClock, MAX_DPR, STILL_TIME } from './canvas/engine';
import { CANVAS_SCENES, densityCount } from './canvas/scenes';
import { bokehDisc, layerStyle, starField } from './cssLayers';
import { MAX_FPS, MOTION_OPTIONS, motionPlan, resolveSceneMotion } from './motion';
import { dataUrlBytes, fitWithin, COMPRESSION_STEPS } from './photo';
import { prng, seedOf } from './prng';
import {
  ANIMATED_BACKGROUNDS,
  DEFAULT_ANIMATED_ID,
  animatedName,
  animatedStillCss,
  getAnimatedBackground,
  isKnownAnimatedId,
  needsBackdrop,
  stillBackgroundCss,
} from './registry';
import { ANIMATED_FALLBACK_CSS, backgroundCss, isAnimatedBackgroundId, isKnownBackground } from '@/lib/backgrounds';
import { BACKGROUND_MOTIONS } from '@/types';

describe('catalogue des fonds animés', () => {
  it('au moins 8 animations, identifiants uniques et bien formés', () => {
    expect(ANIMATED_BACKGROUNDS.length).toBeGreaterThanOrEqual(8);
    const ids = ANIMATED_BACKGROUNDS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const def of ANIMATED_BACKGROUNDS) {
      expect(isAnimatedBackgroundId(def.id)).toBe(true);
      expect(isKnownBackground({ kind: 'animated', value: def.id })).toBe(true);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.description.length).toBeGreaterThan(0);
      expect(def.layers).toBeGreaterThan(0);
      expect(def.fps).toBeLessThanOrEqual(MAX_FPS);
    }
    expect(isKnownAnimatedId(DEFAULT_ANIMATED_ID)).toBe(true);
  });

  it('les identifiants persistés ne changent pas', () => {
    expect(ANIMATED_BACKGROUNDS.map((d) => d.id)).toEqual(['borealis', 'waves', 'flow', 'mesh', 'bokeh', 'starry', 'particles', 'constellation', 'fireflies', 'snow']);
  });

  it('chaque scène à canevas a un dessin, une cadence ≤ 30 et une résolution ≤ 1 ; les autres sont en CSS', () => {
    for (const def of ANIMATED_BACKGROUNDS) {
      const canvas = CANVAS_SCENES[def.id];
      if (def.engine === 'canvas') {
        expect(canvas).toBeDefined();
        expect(canvas?.fps).toBeGreaterThan(0);
        expect(canvas?.fps).toBeLessThanOrEqual(MAX_FPS);
        expect(canvas?.resolution).toBeGreaterThan(0);
        expect(canvas?.resolution).toBeLessThanOrEqual(1);
      } else {
        expect(canvas).toBeUndefined();
        expect(def.fps).toBeGreaterThan(0);
      }
    }
  });

  it('image fixe : propre à chaque animation, sans ressource externe ; repli commun pour un identifiant inconnu', () => {
    const stills = ANIMATED_BACKGROUNDS.map((d) => animatedStillCss(d.id));
    expect(new Set(stills).size).toBe(stills.length);
    for (const still of stills) {
      expect(still).toMatch(/gradient\(/);
      expect(still).not.toMatch(/url\(|https?:|javascript:/i);
    }
    expect(animatedStillCss('futur-fond')).toBe(ANIMATED_FALLBACK_CSS);
    expect(getAnimatedBackground('futur-fond')).toBeUndefined();
    expect(getAnimatedBackground(undefined)).toBeUndefined();
    expect(animatedName('futur-fond')).toBe('Fond animé');
    expect(animatedName('snow')).toBe('Neige');
  });

  it('stillBackgroundCss : inchangé pour les fonds existants, image fixe pour un fond animé', () => {
    for (const bg of [{ kind: 'gradient', value: 'aurora' }, { kind: 'color', value: 'ocean' }, { kind: 'gradient', value: 'inconnu' }] as const) {
      expect(stillBackgroundCss(bg)).toBe(backgroundCss(bg));
    }
    expect(stillBackgroundCss(undefined)).toBe(backgroundCss(undefined));
    expect(stillBackgroundCss({ kind: 'animated', value: 'waves' })).toBe(animatedStillCss('waves'));
  });

  it('needsBackdrop : seulement les fonds animés et les photos floutées', () => {
    const photo = 'data:image/png;base64,AAAA';
    expect(needsBackdrop({ kind: 'gradient', value: 'aurora' })).toBe(false);
    expect(needsBackdrop({ kind: 'color', value: 'ocean' })).toBe(false);
    expect(needsBackdrop({ kind: 'image', value: photo })).toBe(false);
    expect(needsBackdrop({ kind: 'image', value: photo, blur: 0 })).toBe(false);
    expect(needsBackdrop({ kind: 'image', value: photo, blur: 12 })).toBe(true);
    expect(needsBackdrop({ kind: 'animated', value: 'mesh' })).toBe(true);
    expect(needsBackdrop(undefined)).toBe(false);
  });
});

describe('préférence « Animations des fonds »', () => {
  it('prefers-reduced-motion force l’image fixe, quelle que soit la préférence', () => {
    for (const pref of BACKGROUND_MOTIONS) expect(resolveSceneMotion(pref, true)).toBe('still');
  });

  it('activées = pleine vitesse, réduites = lent, désactivées = fixe', () => {
    expect(resolveSceneMotion('on', false)).toBe('full');
    expect(resolveSceneMotion('reduced', false)).toBe('slow');
    expect(resolveSceneMotion('off', false)).toBe('still');
  });

  it('plans : jamais plus de 30 images par seconde ; fixe = aucune image', () => {
    expect(motionPlan('full').fps).toBe(MAX_FPS);
    expect(MAX_FPS).toBeLessThanOrEqual(30);
    expect(motionPlan('slow').fps).toBeLessThan(motionPlan('full').fps);
    expect(motionPlan('slow').timeScale).toBeLessThanOrEqual(0.25);
    expect(motionPlan('still')).toMatchObject({ fps: 0, timeScale: 0 });
  });

  it('une option par valeur de la préférence, dans l’ordre', () => {
    expect(MOTION_OPTIONS.map((o) => o.id)).toEqual([...BACKGROUND_MOTIONS]);
    expect(MOTION_OPTIONS.map((o) => o.label)).toEqual(['Activées', 'Réduites', 'Désactivées']);
  });
});

describe('horloge d’images', () => {
  it('limite la cadence et part de l’image fixe', () => {
    const clock = createFrameClock({ fps: 30, timeScale: 1 });
    expect(clock.tick(0)).toBe(STILL_TIME);
    expect(clock.tick(16)).toBeNull();
    expect(clock.tick(33.4)).toBeCloseTo(STILL_TIME + 0.0334, 4);
    expect(clock.tick(50)).toBeNull();
    let frames = 0;
    for (let now = 50; now <= 1050; now += 1000 / 60) if (clock.tick(now) !== null) frames += 1;
    expect(frames).toBeGreaterThanOrEqual(28);
    expect(frames).toBeLessThanOrEqual(31);
  });

  it('plafonne à 30 images par seconde même si on en demande plus', () => {
    const clock = createFrameClock({ fps: 120, timeScale: 1 });
    clock.tick(0);
    let frames = 0;
    for (let now = 1; now <= 1000; now += 1000 / 120) if (clock.tick(now) !== null) frames += 1;
    expect(frames).toBeLessThanOrEqual(33);
  });

  it('pas de saut de temps après une pause ; temps ralenti en mode réduit', () => {
    const clock = createFrameClock({ fps: 30, timeScale: 0.2, startTime: 0 });
    clock.tick(0);
    expect(clock.tick(50)).toBeCloseTo(0.01, 5);
    clock.resume();
    expect(clock.tick(60_000)).toBeCloseTo(0.01, 5);
    // une image très en retard n'avance pas de plus de 100 ms (× 0,2)
    expect(clock.tick(70_000)).toBeCloseTo(0.03, 5);
    expect(clock.time()).toBeCloseTo(0.03, 5);
  });

  it('fps 0 : une seule image', () => {
    const clock = createFrameClock({ fps: 0, timeScale: 0 });
    expect(clock.tick(0)).toBe(STILL_TIME);
    expect(clock.tick(10_000)).toBeNull();
  });

  it('devicePixelRatio plafonné', () => {
    expect(cappedDpr(1)).toBe(1);
    expect(cappedDpr(3)).toBe(MAX_DPR);
    expect(cappedDpr(undefined)).toBe(1);
    expect(cappedDpr(0)).toBe(1);
    expect(cappedDpr(2, 1)).toBe(1);
  });
});

describe('scènes', () => {
  it('densité bornée : le coût n’explose pas sur un grand écran', () => {
    expect(densityCount(100, 62, 10_000, 12, 90)).toBe(12);
    expect(densityCount(1280, 800, 16_000, 12, 90)).toBe(64);
    expect(densityCount(3840, 2160, 16_000, 12, 90)).toBe(90);
  });

  it('générateur déterministe : mêmes scènes à chaque montage', () => {
    const a = prng(seedOf('bokeh-3'));
    const b = prng(seedOf('bokeh-3'));
    const values = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(values);
    for (const v of values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(seedOf('a')).not.toBe(seedOf('b'));
    expect(starField(0)).toBe(starField(0));
    expect(starField(0)).not.toBe(starField(1));
    expect(bokehDisc(2)).toEqual(bokehDisc(2));
  });

  it('calques calculés : étoiles en ombres, disques de bokeh dans le cadre', () => {
    expect(starField(0, 5).split('rgba(').length - 1).toBe(5);
    expect(layerStyle('starry', 0)?.boxShadow).toContain('cqw');
    expect(layerStyle('starry', 6)).toBeUndefined();
    expect(layerStyle('waves', 0)).toBeUndefined();
    for (let i = 0; i < 14; i += 1) {
      const disc = bokehDisc(i);
      const x = parseFloat(disc['--x'] ?? '');
      const y = parseFloat(disc['--y'] ?? '');
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
      // assez discret pour que le texte clair reste lisible par-dessus
      expect(parseFloat(disc['--o'] ?? '1')).toBeLessThanOrEqual(0.27);
    }
  });
});

describe('photo de fond', () => {
  it('poids d’une data URL base64', () => {
    expect(dataUrlBytes('data:image/png;base64,AAAA')).toBe(3);
    expect(dataUrlBytes('data:image/png;base64,AAA=')).toBe(2);
    expect(dataUrlBytes('data:image/png;base64,AA==')).toBe(1);
    expect(dataUrlBytes('pas une data url')).toBe(0);
  });

  it('réduction : garde les proportions, n’agrandit jamais', () => {
    expect(fitWithin(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitWithin(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 });
    expect(fitWithin(800, 600, 1920)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(0, 0, 1920)).toEqual({ width: 0, height: 0 });
  });

  it('essais de compression du plus fidèle au plus léger', () => {
    for (let i = 1; i < COMPRESSION_STEPS.length; i += 1) {
      expect(COMPRESSION_STEPS[i]!.max).toBeLessThan(COMPRESSION_STEPS[i - 1]!.max);
      expect(COMPRESSION_STEPS[i]!.quality).toBeLessThan(COMPRESSION_STEPS[i - 1]!.quality);
    }
  });
});

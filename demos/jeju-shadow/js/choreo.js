// Choreography: pose library + authored root/pose tracks for every actor, sampled as pure functions of scene time.
// Pose coordinates are fractions of the actor's height H in the actor's own plane: f = forward, y = up, root between the feet.
// Hands/feet are IK targets; w* are weapon angles in degrees (0 = forward, 90 = up, −90 = down).

const POSE_BASE = { P: [0, 0.52], sp: 2, hd: 0, R: [0.04, 0.47], L: [-0.03, 0.47], fR: [0.05, 0.035], fL: [-0.06, 0.035], wR: -85, wL: -85, ex: 0, rot: 0 };
const p = (o) => ({ ...POSE_BASE, ...o, fR: o.fR ? [o.fR[0], o.fR[1] ?? 0.035] : POSE_BASE.fR, fL: o.fL ? [o.fL[0], o.fL[1] ?? 0.035] : POSE_BASE.fL });

export const POSES = {
  // ── shared ──
  stand: p({}),
  // ── Sasuke (katana in R, L free for seals / Chidori) ──
  sReady: p({ P: [0, .50], sp: 6, hd: 2, R: [.07, .53], L: [.03, .50], fR: [.13], fL: [-.12] }),
  sDraw: p({ P: [.03, .48], sp: 10, R: [.24, .62], L: [-.02, .52], fR: [.17], fL: [-.14], wR: 30 }),
  sGuard: p({ P: [0, .48], sp: 8, R: [.20, .55], L: [.07, .62], fR: [.15], fL: [-.15], wR: 28 }),
  sGuard2: p({ P: [0, .48], sp: 9, R: [.17, .60], L: [.14, .58], fR: [.15], fL: [-.15], wR: 42 }),
  sFocus: p({ P: [0, .48], sp: 7, hd: -2, R: [.20, .55], L: [.07, .62], fR: [.15], fL: [-.15], wR: 28, ex: 1 }),
  sLookUp: p({ P: [0, .48], sp: 3, hd: -30, R: [.20, .55], L: [.07, .62], fR: [.15], fL: [-.15], wR: 28, ex: 1 }),
  sParryOut: p({ P: [.02, .48], sp: 12, R: [.24, .64], L: [.05, .60], fR: [.16], fL: [-.15], wR: 58 }),
  sDeflect: p({ P: [.03, .48], sp: 10, R: [.10, .60], L: [.31, .60], fR: [.17], fL: [-.15], wR: 80 }),
  sThrust: p({ P: [.09, .45], sp: 16, hd: 4, R: [.42, .66], L: [-.06, .60], fR: [.30], fL: [-.17], wR: 6 }),
  sBind: p({ P: [.02, .47], sp: 12, R: [.20, .66], L: [.17, .70], fR: [.15], fL: [-.15], wR: 62, ex: 3 }),
  sKnee: p({ P: [.03, .51], sp: 2, R: [.16, .63], L: [.10, .67], fR: [.13, .24], fL: [-.07], wR: 58, ex: 3 }),
  sHitFace: p({ P: [-.04, .49], sp: -10, hd: -18, R: [.12, .52], L: [.02, .70], fR: [.12], fL: [-.17], wR: 25, ex: 2 }),
  sSpinLow: p({ P: [-.04, .35], sp: 28, hd: 10, R: [.30, .34], L: [-.06, .26], fR: [.20], fL: [-.26], wR: -8 }),
  sHalfStep: p({ P: [-.04, .48], sp: 4, R: [.16, .56], L: [.05, .62], fR: [.06], fL: [-.20], wR: 30 }),
  sWristGrab: p({ P: [.02, .47], sp: 10, R: [.22, .62], L: [.30, .56], fR: [.15], fL: [-.14], wR: 48, ex: 1 }),
  sPommel: p({ P: [.07, .47], sp: 14, R: [.32, .64], L: [.24, .56], fR: [.20], fL: [-.13], wR: 165, ex: 3 }),
  sJump: p({ P: [0, .55], sp: 18, hd: 6, R: [.18, .66], L: [.02, .62], fR: [.08, .28], fL: [-.08, .30], wR: 10 }),
  sCrouch: p({ P: [0, .40], sp: 16, R: [.20, .50], L: [.05, .56], fR: [.14], fL: [-.16], wR: 20 }),
  sHandSpin: p({ P: [.02, .36], sp: 45, hd: 20, R: [.30, .56], L: [.20, .035], fR: [-.10, .30], fL: [-.24, .22], wR: 150 }),
  sParryHigh: p({ P: [.01, .48], sp: 6, hd: -4, R: [.16, .76], L: [.06, .66], fR: [.14], fL: [-.15], wR: 80, ex: 1 }),
  sLandOne: p({ P: [.01, .43], sp: 16, R: [.26, .50], L: [-.10, .64], fR: [.05], fL: [-.13, .17], wR: 12 }),
  sPushed: p({ P: [-.06, .47], sp: -16, hd: -12, R: [.10, .50], L: [.08, .62], fR: [.10], fL: [-.19], wR: -15, ex: 2 }),
  sBrake: p({ P: [-.03, .37], sp: 24, hd: 6, R: [.30, .22], L: [.12, .46], fR: [.28], fL: [-.26], wR: -55, ex: 3 }),
  sSlashUp: p({ P: [.04, .47], sp: 6, R: [.18, .82], L: [.06, .62], fR: [.16], fL: [-.15], wR: 110 }),
  sSlashDown: p({ P: [.07, .44], sp: 20, R: [.36, .50], L: [.04, .60], fR: [.22], fL: [-.16], wR: -20, ex: 3 }),
  sBrace: p({ P: [-.05, .44], sp: -6, hd: -8, R: [.05, .56], L: [.10, .66], fR: [.16], fL: [-.22], wR: -20, ex: 2 }),
  sParryCrush: p({ P: [-.02, .36], sp: 6, hd: 6, R: [.14, .72], L: [.18, .74], fR: [.18], fL: [-.20], wR: 175, ex: 3 }),
  sSlide: p({ P: [.06, .42], sp: 22, R: [.30, .58], L: [0, .55], fR: [.24], fL: [-.20], wR: 20 }),
  sChidori: p({ P: [0, .47], sp: 10, hd: 6, R: [-.02, .55], L: [.24, .55], fR: [.15], fL: [-.16], wR: -130, ex: 3 }),
  sNagashi: p({ P: [.02, .33], sp: 38, hd: 20, R: [-.06, .44], L: [.22, .04], fR: [.16], fL: [-.24], wR: -150, ex: 3 }),
  sSeal: p({ P: [0, .50], sp: 4, R: [.13, .66], L: [.13, .66], fR: [.10], fL: [-.15], ex: 1 }),
  sSeal2: p({ P: [0, .50], sp: 4, R: [.14, .70], L: [.12, .64], fR: [.10], fL: [-.15], ex: 1 }),
  sFireball: p({ P: [-.02, .50], sp: -6, hd: -6, R: [.09, .80], L: [.07, .79], fR: [.18], fL: [-.15], ex: 3 }),
  sStand: p({ P: [0, .51], sp: 4, hd: 2, R: [.05, .47], L: [.02, .48], fR: [.07], fL: [-.09], ex: 4 }),
  sWipe: p({ P: [0, .50], sp: 4, hd: 6, R: [.10, .48], L: [.07, .88], fR: [.10], fL: [-.13], ex: 4 }),
  sEyes: p({ P: [0, .50], sp: 3, hd: -8, R: [.06, .48], L: [.03, .49], fR: [.10], fL: [-.12], ex: 1 }),
  sThrown: p({ P: [-.06, .50], sp: -35, hd: -25, R: [-.05, .70], L: [.05, .75], fR: [.15, .15], fL: [-.05, .20], wR: -40, ex: 2 }),
  sLand2: p({ P: [0, .34], sp: 28, R: [.25, .25], L: [.10, .06], fR: [.18], fL: [-.24], wR: -40, ex: 4 }),
  sRibs: p({ P: [0, .47], sp: 6, R: [.14, .52], L: [.22, .66], fR: [.16], fL: [-.17], wR: -40, ex: 1 }),
  sTwist: p({ P: [0, .46], sp: 10, R: [.05, .55], L: [.26, .62], fR: [.15], fL: [-.17], wR: -80, ex: 3 }),
  sAmaterasu: p({ P: [0, .47], sp: 4, hd: -4, R: [.12, .52], L: [.06, .87], fR: [.15], fL: [-.16], wR: -60, ex: 3 }),
  sSpikeTurn: p({ P: [.02, .46], sp: 12, R: [.20, .56], L: [.33, .62], fR: [.17], fL: [-.15], wR: -40, ex: 3 }),
  sStrike: p({ P: [.09, .44], sp: 18, R: [.40, .72], L: [.02, .60], fR: [.30], fL: [-.18], wR: 30, ex: 3 }),
  sOnEdge: p({ P: [0, .22], sp: 60, hd: 30, R: [.32, .20], L: [.05, .035], fR: [.10], fL: [-.34, .06], wR: -10, ex: 2 }),
  sKick: p({ P: [-.04, .40], sp: -30, hd: -10, R: [.10, .30], L: [-.10, .50], fR: [.36, .44], fL: [-.05], wR: -70, ex: 3 }),
  sUnload: p({ P: [.02, .47], sp: 8, R: [.20, .50], L: [.06, .62], fR: [.10], fL: [-.20, .06], wR: 25, ex: 4 }),
  sRinnegan: p({ P: [.02, .47], sp: 6, hd: -4, R: [.20, .50], L: [.06, .62], fR: [.10], fL: [-.20, .06], wR: 25, ex: 1 }),
  sSwapStrike: p({ P: [.08, .44], sp: 16, R: [.40, .70], L: [0, .60], fR: [.28], fL: [-.18], wR: 20, ex: 3 }),
  sHitElbow: p({ P: [-.05, .46], sp: -14, hd: -14, R: [.18, .66], L: [.06, .60], fR: [.12], fL: [-.18], wR: 50, ex: 2 }),
  sJumpBack: p({ P: [-.02, .52], sp: -5, R: [.18, .58], L: [-.05, .62], fR: [.10, .20], fL: [-.12, .15], wR: 20 }),
  sCore: p({ P: [0, .48], sp: 4, R: [.16, .54], L: [.10, .64], fR: [.15], fL: [-.15], wR: -30, ex: 3 }),
  sRaiseLeft: p({ P: [0, .49], sp: -4, hd: -22, R: [.15, .52], L: [.04, 1.12], fR: [.15], fL: [-.15], wR: -35, ex: 3 }),
  sLowerLeft: p({ P: [.02, .47], sp: 12, hd: 2, R: [.15, .52], L: [.36, .66], fR: [.17], fL: [-.15], wR: -35, ex: 3 }),
  sFall: p({ P: [0, .50], sp: -20, hd: -20, rot: -25, R: [.10, .75], L: [-.15, .70], fR: [.12, .20], fL: [-.10, .12], wR: -60, ex: 2 }),
  sLandHeavy: p({ P: [0, .22], sp: 45, hd: 25, R: [.28, .06], L: [.18, .035], fR: [.22], fL: [-.22, .05], ex: 2 }),
  sLieSide: p({ P: [0, .12], sp: 75, hd: 20, R: [.36, .04], L: [.30, .08], fR: [0], fL: [-.30, .05], ex: 4 }),
  sTryRise: p({ P: [0, .26], sp: 40, R: [.25, .035], L: [.12, .30], fR: [.15], fL: [-.20, .06], ex: 4 }),
  sRise3: p({ P: [.02, .32], sp: 48, hd: 10, R: [.30, .035], L: [.10, .30], fR: [.14], fL: [-.18], ex: 4 }),
  sTired: p({ P: [0, .47], sp: 14, hd: 10, R: [.10, .43], L: [.02, .42], fR: [.08], fL: [-.12], ex: 4 }),
  sStep: p({ P: [.04, .46], sp: 16, hd: 8, R: [.12, .45], L: [0, .46], fR: [.18], fL: [-.08, .05], ex: 4 }),
  sPunch: p({ P: [.06, .45], sp: 16, R: [.30, .58], L: [.06, .62], fR: [.18], fL: [-.13], ex: 3 }),
  sHitCheek: p({ P: [-.04, .46], sp: -6, hd: -22, R: [.08, .52], L: [.04, .62], fR: [.12], fL: [-.16], ex: 2 }),
  sGrab: p({ P: [.03, .45], sp: 18, hd: 10, R: [.22, .68], L: [.21, .64], fR: [.14], fL: [-.12], ex: 4 }),
  sUnderRibs: p({ P: [.06, .43], sp: 18, R: [.28, .52], L: [.12, .66], fR: [.18], fL: [-.12], ex: 3 }),
  sFreeze: p({ P: [.03, .45], sp: 14, hd: 12, R: [.16, .66], L: [-.02, .50], fR: [.14], fL: [-.12, .05], ex: 2 }),
  sLastHit: p({ P: [.06, .44], sp: 18, R: [.27, .60], L: [.02, .50], fR: [.16], fL: [-.10], ex: 3 }),
  sBuckle: p({ P: [-.02, .28], sp: 20, hd: 20, R: [.10, .30], L: [0, .28], fR: [.16], fL: [-.10], ex: 4 }),
  sLie: p({ P: [0, .07], sp: 0, hd: -4, rot: -84, R: [.06, .44], L: [-.05, .46], fR: [.06], fL: [-.05], ex: 4 }),

  // ── Jin-Woo (Kasaka in L, Demon King's dagger in R; R in reverse grip from 2.40) ──
  jStand: p({ P: [0, .52], sp: 3, R: [.05, .47], L: [.04, .47], fR: [-.05], fL: [.06], wR: -88, wL: -88 }),
  jReverse: p({ P: [0, .51], sp: 5, R: [.10, .52], L: [.06, .48], fR: [-.07], fL: [.08], wR: -150, wL: -70, ex: 1 }),
  jStance: p({ P: [0, .47], sp: 14, hd: 2, R: [.17, .60], L: [.24, .54], fR: [-.15], fL: [.16], wR: -125, wL: 12, ex: 1 }),
  jPush: p({ P: [-.02, .44], sp: 22, R: [.12, .56], L: [.20, .52], fR: [-.20], fL: [.14], wR: -130, wL: 5, ex: 1 }),
  jDash: p({ P: [.10, .40], sp: 42, hd: -14, R: [.02, .46], L: [.14, .44], fR: [-.36, .10], fL: [.20], wR: -155, wL: -15, ex: 3 }),
  jStrikeR: p({ P: [.06, .45], sp: 22, R: [.34, .68], L: [.10, .50], fR: [-.20], fL: [.22], wR: 120, wL: 0, ex: 3 }),
  jSecond: p({ P: [.07, .45], sp: 20, R: [.20, .62], L: [.36, .58], fR: [-.18], fL: [.24], wR: -130, wL: 5, ex: 3 }),
  jCut: p({ P: [-.03, .47], sp: -4, hd: -6, R: [.10, .58], L: [.20, .52], fR: [-.16], fL: [.16], wR: -120, wL: 10, ex: 2 }),
  jCross: p({ P: [.05, .46], sp: 20, R: [.27, .68], L: [.27, .62], fR: [-.18], fL: [.20], wR: 150, wL: 95, ex: 3 }),
  jThighBlock: p({ P: [.03, .47], sp: 14, R: [.24, .64], L: [.22, .60], fR: [-.14], fL: [.10, .20], wR: 150, wL: 90, ex: 3 }),
  jElbow: p({ P: [.07, .47], sp: 14, hd: 2, R: [.13, .75], L: [.16, .54], fR: [-.18], fL: [.22], wR: -150, wL: 15, ex: 3 }),
  jCircle: p({ P: [.04, .42], sp: 30, R: [.08, .52], L: [.14, .50], fR: [-.18, .06], fL: [.18], wR: -150, wL: 0, ex: 1 }),
  jThrust: p({ P: [.08, .42], sp: 26, R: [.06, .60], L: [.44, .48], fR: [-.24], fL: [.24], wR: -140, wL: -5, ex: 3 }),
  jGrabbed: p({ P: [.06, .44], sp: 20, R: [.20, .62], L: [.38, .52], fR: [-.20], fL: [.20], wR: -100, wL: 0, ex: 3 }),
  jPommeled: p({ P: [-.04, .46], sp: -2, hd: 12, R: [.14, .52], L: [.18, .46], fR: [-.16], fL: [.14], wR: -130, wL: -30, ex: 2 }),
  jLowSwing: p({ P: [.06, .30], sp: 40, hd: 4, R: [.30, .16], L: [.04, .42], fR: [-.30], fL: [.22], wR: -10, wL: -40, ex: 3 }),
  jArcs: p({ P: [.04, .44], sp: 16, R: [.28, .74], L: [.22, .50], fR: [-.16], fL: [.18], wR: 100, wL: 30, ex: 3 }),
  jArcs2: p({ P: [.05, .42], sp: 22, R: [.20, .52], L: [.32, .66], fR: [-.18], fL: [.20], wR: -140, wL: 70, ex: 3 }),
  jHook: p({ P: [.06, .45], sp: 16, R: [.30, .64], L: [.16, .56], fR: [-.16], fL: [.20], wR: -150, wL: 0, ex: 3 }),
  jKneePalm: p({ P: [.08, .50], sp: 6, R: [.40, .68], L: [.10, .60], fR: [-.15], fL: [.18, .30], wR: -170, wL: -10, ex: 3 }),
  jGrip: p({ P: [0, .47], sp: 12, R: [.15, .62], L: [.24, .54], fR: [-.15], fL: [.16], wR: 60, wL: 12, ex: 1 }),
  jPalmOpen: p({ P: [0, .49], sp: 6, R: [.36, .74], L: [.10, .52], fR: [-.12], fL: [.14], wR: -175, wL: -60, ex: 1 }),
  jClench: p({ P: [0, .48], sp: 8, R: [.31, .72], L: [.10, .52], fR: [-.12], fL: [.14], wR: -175, wL: -60, ex: 3 }),
  jHoldRock: p({ P: [0, .49], sp: 2, hd: -6, R: [.24, .82], L: [.12, .52], fR: [-.12], fL: [.14], wR: -175, wL: -60, ex: 1 }),
  jCommand: p({ P: [0, .50], sp: -2, hd: -3, R: [.30, .52], L: [.06, .46], fR: [-.10], fL: [.12], wR: -170, wL: -80, ex: 1 }),
  jShockHit: p({ P: [-.03, .47], sp: -10, hd: -8, R: [.10, .62], L: [.16, .60], fR: [-.16], fL: [.14], wR: -140, wL: 0, ex: 2 }),
  jJumpBack: p({ P: [-.04, .50], sp: -8, R: [.14, .62], L: [.20, .56], fR: [-.12, .20], fL: [.04, .18], wR: -140, wL: 20, ex: 2 }),
  jRun: p({ P: [.06, .42], sp: 30, R: [.06, .50], L: [.16, .48], fR: [-.26, .08], fL: [.20], wR: -150, wL: 0, ex: 3 }),
  jCover: p({ P: [0, .32], sp: 30, R: [.15, .40], L: [.20, .35], fR: [-.18], fL: [.15], wR: -140, wL: -20, ex: 1 }),
  jBurned: p({ P: [-.02, .33], sp: 22, hd: -10, R: [.10, .46], L: [.24, .52], fR: [-.18], fL: [.15], wR: -140, wL: -20, ex: 2 }),
  jEvaluate: p({ P: [0, .50], sp: 6, hd: 14, R: [.22, .62], L: [.05, .46], fR: [-.08], fL: [.10], wR: -170, wL: -80, ex: 1 }),
  jStraight: p({ P: [0, .51], sp: 2, hd: -2, R: [.12, .48], L: [.10, .48], fR: [-.08], fL: [.10], wR: -150, wL: -80, ex: 1 }),
  jArmBurn: p({ P: [-.04, .46], sp: -6, hd: -8, R: [.24, .66], L: [0, .50], fR: [-.18], fL: [.14], wR: -120, wL: -40, ex: 2 }),
  jIllusion: p({ P: [0, .46], sp: 6, hd: 8, R: [.14, .56], L: [.20, .52], fR: [-.15], fL: [.15], wR: -125, wL: 10, ex: 3 }),
  jBloodlust: p({ P: [0, .48], sp: -10, hd: -10, R: [.30, .48], L: [.28, .50], fR: [-.18], fL: [.18], wR: -120, wL: -60, ex: 3 }),
  jGesture: p({ P: [0, .49], sp: 4, R: [.30, .70], L: [.08, .46], fR: [-.12], fL: [.14], wR: -170, wL: -80, ex: 1 }),
  jLeap: p({ P: [.04, .52], sp: 30, hd: -10, R: [.24, .62], L: [.30, .55], fR: [-.20, .20], fL: [.10, .25], wR: -110, wL: 10, ex: 3 }),
  jKicked: p({ P: [-.06, .50], sp: -38, hd: -20, R: [-.04, .70], L: [.06, .72], fR: [.10, .20], fL: [.20, .15], wR: -140, wL: -20, ex: 2 }),
  jLand2: p({ P: [0, .34], sp: 30, R: [.16, .10], L: [.26, .04], fR: [-.22], fL: [.18], wR: -140, wL: -30, ex: 4 }),
  jStraighten: p({ P: [0, .47], sp: 12, hd: 8, R: [.18, .56], L: [.06, .46], fR: [-.12], fL: [.12], wR: -150, wL: -80, ex: 4 }),
  jElbowBack: p({ P: [.04, .46], sp: 8, R: [.10, .76], L: [.18, .56], fR: [-.14], fL: [.16], wR: -160, wL: 10, ex: 3 }),
  jSummonBig: p({ P: [0, .49], sp: -4, hd: -6, R: [.34, .58], L: [.32, .56], fR: [-.14], fL: [.14], wR: -170, wL: -90, ex: 3 }),
  jFormation: p({ P: [0, .49], sp: 2, R: [.36, .62], L: [.06, .46], fR: [-.12], fL: [.14], wR: -170, wL: -80, ex: 3 }),
  jWedge: p({ P: [.10, .42], sp: 38, hd: -10, R: [.16, .50], L: [.30, .50], fR: [-.30, .12], fL: [.16], wR: -150, wL: 20, ex: 3 }),
  jStrain: p({ P: [.02, .38], sp: 44, hd: 10, R: [.10, .36], L: [.24, .42], fR: [-.16], fL: [.18], wR: -150, wL: 0, ex: 2 }),
  jFall: p({ P: [0, .50], sp: -18, hd: -22, rot: -28, R: [.14, .72], L: [-.12, .68], fR: [.10, .22], fL: [-.12, .12], wR: -100, wL: -40, ex: 2 }),
  jPullHand: p({ P: [0, .14], sp: 72, hd: 16, R: [.40, .10], L: [.28, .05], fR: [0], fL: [-.30, .05], ex: 4 }),
  // ── Igris (two-handed sword in both hands, wR drives the blade) ──
  igRise: p({ P: [0, .25], sp: 30, hd: 20, R: [.12, .12], L: [.08, .10], fR: [.18], fL: [-.15], wR: -100 }),
  igLow: p({ P: [0, .47], sp: 10, R: [.17, .44], L: [.12, .47], fR: [.16], fL: [-.17], wR: -35 }),
  igRaise: p({ P: [-.02, .50], sp: -6, hd: -4, R: [.02, .98], L: [0, .94], fR: [.18], fL: [-.17], wR: 105 }),
  igStrike: p({ P: [.06, .42], sp: 22, R: [.30, .46], L: [.26, .48], fR: [.26], fL: [-.20], wR: -15 }),
  igPress: p({ P: [.05, .44], sp: 16, R: [.26, .56], L: [.22, .58], fR: [.24], fL: [-.20], wR: 5 }),
  igBrace: p({ P: [0, .42], sp: 20, hd: 10, R: [.22, .42], L: [.20, .46], fR: [.18], fL: [-.18], wR: -85 }),
  igRun: p({ P: [.06, .44], sp: 24, R: [.12, .48], L: [.08, .50], fR: [-.18, .10], fL: [.22], wR: -150 }),
  igAxis: p({ P: [0, .48], sp: 6, R: [.26, .62], L: [.22, .62], fR: [.18], fL: [-.16], wR: 8 }),
  // ── Beru (claws, digitigrade legs) ──
  beRise: p({ P: [0, .20], sp: 50, hd: 40, R: [.15, .10], L: [.10, .08], fR: [.15], fL: [-.15] }),
  beCrouch: p({ P: [0, .24], sp: 46, hd: -20, R: [.30, .20], L: [.24, .22], fR: [.18], fL: [-.20] }),
  beLeap1: p({ P: [.10, .40], sp: 50, hd: -30, R: [.38, .40], L: [.30, .42], fR: [-.32, .05], fL: [-.20, .08] }),
  beLeap2: p({ P: [0, .50], sp: 60, hd: -40, R: [.50, .50], L: [.45, .46], fR: [-.40, .30], fL: [-.36, .36] }),
  beLeap3: p({ P: [0, .50], sp: 35, hd: -20, R: [.45, .62], L: [.40, .40], fR: [.10, .20], fL: [-.05, .18] }),
  beClaw: p({ P: [.06, .40], sp: 30, R: [.48, .48], L: [.12, .56], fR: [.22], fL: [-.22] }),
  beRun: p({ P: [.04, .36], sp: 40, hd: -15, R: [.24, .34], L: [.10, .40], fR: [-.24, .10], fL: [.20] }),
  beBrake: p({ P: [-.04, .34], sp: 16, R: [.25, .50], L: [.30, .45], fR: [.32], fL: [-.10] }),
  beBurn: p({ P: [-.02, .40], sp: -10, hd: -25, R: [.10, .70], L: [.20, .64], fR: [.16], fL: [-.16] }),
  beTip: p({ P: [.05, .45], sp: 70, hd: -60, R: [.62, .54], L: [.58, .48], fR: [-.40, .35], fL: [-.36, .40] }),
  beGround: p({ P: [.04, .30], sp: 58, R: [.42, .035], L: [.36, .035], fR: [.10], fL: [-.24] }),
  beIdle: p({ P: [0, .42], sp: 16, hd: -10, R: [.22, .44], L: [.16, .46], fR: [.16], fL: [-.18] }),
  // ── Iron (shield in L, axe in R) ──
  irStand: p({ P: [0, .48], sp: 6, R: [.12, .46], L: [.24, .58], fR: [.14], fL: [-.14], wR: -60 }),
  irBrace: p({ P: [.02, .40], sp: 18, R: [.10, .44], L: [.30, .52], fR: [.24], fL: [-.22], wR: -60 }),
};

// ── Track helpers ───────────────────────────────────────────────────────────────
// K(t, x, pose, {z, h, f, e, a (alpha), o (pose overrides)})
const K = (t, x, pose, o = {}) => ({ t, x, pose, ...o });

function prep(keys, def) {
  let prev = { z: 0, h: 0, f: 1, a: 1, ...def };
  return keys.map((k) => { const r = { ...prev, o: undefined, e: undefined, ...k }; prev = { z: r.z, h: r.h, f: r.f, a: r.a, gz: r.gz }; return r; });
}

// ── Sasuke ──
const S_KEYS = prep([
  K(0, -6, 'stand'), K(1.2, -6, 'sReady'), K(3.2, -6, 'sReady'), K(4.30, -5.75, 'sReady'),
  K(4.45, -5.45, 'sDraw', { e: 'o' }), K(4.60, -5.36, 'sParryOut', { e: 'o' }), K(4.65, -5.36, 'sParryOut', { e: 's' }), K(4.80, -5.31, 'sParryOut'),
  K(5.00, -5.25, 'sDeflect'), K(5.30, -5.2, 'sGuard'), K(5.60, -4.98, 'sThrust', { e: 'o' }), K(5.75, -4.98, 'sThrust'), K(6.05, -5.1, 'sGuard'),
  K(6.20, -5.05, 'sBind'), K(6.60, -5.02, 'sBind'), K(6.80, -4.98, 'sKnee', { e: 'o' }), K(7.05, -5.02, 'sBind'),
  K(7.40, -5.15, 'sHitFace', { e: 'o' }), K(7.47, -5.15, 'sHitFace', { e: 's' }), K(7.90, -5.6, 'sSpinLow'), K(8.20, -6.1, 'sSpinLow'), K(8.70, -6.6, 'sGuard'),
  K(10.40, -6.6, 'sGuard', { o: { hd: -6 } }), K(11.00, -6.6, 'sFocus'), K(12.20, -6.6, 'sGuard'),
  K(12.70, -6.86, 'sHalfStep', { z: -0.35 }), K(13.10, -6.8, 'sWristGrab', { z: -0.3 }), K(13.65, -6.76, 'sWristGrab'),
  K(13.80, -6.62, 'sPommel', { e: 'o' }), K(13.87, -6.62, 'sPommel', { e: 's' }), K(14.30, -7.0, 'sGuard', { z: 0 }), K(15.30, -7.0, 'sGuard'),
  K(15.55, -6.92, 'sCrouch'), K(15.80, -6.6, 'sJump', { h: 1.05, e: 'o' }), K(16.20, -6.25, 'sJump', { h: 0.55 }), K(16.50, -6.0, 'sHandSpin', { h: 0, e: 'i' }),
  K(16.90, -5.8, 'sCrouch'), K(17.20, -5.6, 'sParryHigh', { e: 'o' }), K(17.45, -5.5, 'sParryOut'), K(17.75, -5.42, 'sJump', { h: 0.45 }),
  K(18.40, -5.3, 'sLandOne', { h: 0, e: 'i' }), K(19.20, -5.2, 'sGuard'), K(19.70, -5.2, 'sGuard'),
  K(20.30, -5.35, 'sPushed', { e: 'o' }), K(20.42, -5.62, 'sPushed'), K(21.40, -7.5, 'sBrake', { e: 'o' }), K(22.30, -7.42, 'sGuard'),
  K(23.00, -7.42, 'sGuard2'), K(23.80, -7.42, 'sLookUp'), K(24.60, -7.42, 'sGuard'),
  // Act 2
  K(26.40, -7.42, 'sGuard'), K(27.40, -7.5, 'sGuard'), K(27.78, -7.6, 'sSlashUp'), K(28.00, -7.7, 'sSlashDown', { e: 'o' }), K(28.30, -7.8, 'sBrace'),
  K(29.20, -8.0, 'sGuard'), K(33.30, -8.0, 'sGuard'), K(34.20, -7.9, 'sParryHigh'), K(35.40, -8.1, 'sParryCrush', { e: 'o' }), K(35.47, -8.1, 'sParryCrush', { e: 's' }),
  K(36.20, -6.8, 'sSlide', { z: 1.0 }), K(36.90, -6.4, 'sGuard', { z: 0.9 }), K(37.80, -6.3, 'sChidori', { z: 0.8 }), K(38.25, -6.3, 'sNagashi'), K(38.90, -6.3, 'sNagashi'),
  K(39.60, -6.3, 'sChidori'), K(40.60, -6.3, 'sGuard'), K(41.80, -6.4, 'sGuard'), K(42.40, -6.4, 'sGuard', { o: { hd: 4 } }), K(43.10, -6.4, 'sGuard', { f: -1 }),
  K(43.60, -6.2, 'sGuard'), K(44.20, -3.2, 'sSlide', { z: 1.2, f: 1, e: 'o' }), K(44.80, -2.4, 'sGuard', { z: 1.0 }),
  K(45.20, -2.1, 'sSeal', { z: 0.9 }), K(45.65, -1.7, 'sSeal2', { z: 0.75 }), K(46.10, -1.2, 'sSeal', { z: 0.6 }), K(46.20, -1.0, 'sFireball', { z: 0.5 }),
  K(47.20, -1.0, 'sFireball'), K(47.70, -1.0, 'sStand', { z: 0.4 }), K(50.40, -1.0, 'sStand'), K(51.20, -1.0, 'sWipe'), K(51.90, -1.0, 'sStand'),
  K(52.40, -1.0, 'sEyes'), K(53.20, -1.0, 'sEyes'), K(53.90, -1.0, 'sDraw', { z: 0.3 }), K(54.60, -1.0, 'sGuard'),
  // Act 3
  K(56.60, -1.0, 'sGuard'), K(57.00, -1.2, 'sBrace', { e: 'o' }), K(57.40, -1.75, 'sThrown', { h: 0.3 }), K(57.85, -1.85, 'sLand2', { h: 0, e: 'i' }),
  K(58.20, -1.8, 'sRibs'), K(60.20, -1.8, 'sRibs'), K(61.40, -1.86, 'sBrace', { e: 'o' }), K(62.20, -1.8, 'sTwist', { f: -1 }), K(62.90, -1.8, 'sRibs', { f: 1 }),
  K(63.40, -1.8, 'sAmaterasu'), K(64.60, -1.8, 'sAmaterasu'), K(65.40, -1.8, 'sRibs'), K(68.80, -1.8, 'sRibs'), K(69.40, -1.7, 'sSpikeTurn', { e: 'o' }),
  K(70.20, -1.8, 'sRibs'), K(70.60, -1.8, 'sTwist', { f: -1 }), K(71.40, -1.8, 'sRibs', { f: 1 }), K(74.20, -1.8, 'sGuard', { o: { hd: -4 } }),
  K(75.40, -1.8, 'sFocus'), K(76.60, -1.8, 'sGuard'), K(77.00, 1.2, 'sStrike', { e: 'o' }), K(77.15, 1.2, 'sStrike'), K(78.00, -0.6, 'sGuard', { z: 0.2 }),
  K(80.40, -0.6, 'sGuard'), K(81.40, -0.6, 'sGuard', { o: { hd: 8 } }), K(82.30, -0.6, 'sBrace'), K(83.40, -0.8, 'sBrace', { o: { sp: -14 } }),
  K(84.20, -1.0, 'sOnEdge', { e: 'i' }), K(85.20, -1.0, 'sOnEdge'), K(85.80, -1.0, 'sKick', { e: 'o' }), K(86.30, -1.2, 'sKick'),
  K(87.00, -3.4, 'sLand2', { e: 'o' }), K(88.20, -3.4, 'sLand2'), K(89.40, -3.4, 'sUnload'),
  // Act 4
  K(92.00, -3.4, 'sUnload'), K(93.6, -3.4, 'sRinnegan'), K(95.40, -3.4, 'sGuard'), K(95.98, -3.4, 'sGuard'),
  K(96.00, 1.9, 'sGuard', { z: -5.8, e: 's' }), K(96.50, 1.4, 'sSwapStrike', { z: -3.2 }), K(97.00, 0.6, 'sSwapStrike', { z: -1.2, e: 'o' }),
  K(97.60, 0.1, 'sGuard', { z: -0.7 }), K(98.20, -0.2, 'sHitElbow', { z: -0.5, e: 'o' }), K(98.27, -0.2, 'sHitElbow', { e: 's' }),
  K(99.20, -3.0, 'sJumpBack', { z: 0, h: 0.7 }), K(99.70, -4.0, 'sGuard', { h: 0, e: 'i' }), K(100.80, -4.0, 'sCore'),
  K(101.60, -4.0, 'sCore', { h: 1.5 }), K(103.20, -4.0, 'sCore', { h: 18, e: 'io' }), K(104.80, -4.0, 'sCore', { h: 30 }),
  K(111.20, -4.0, 'sCore'), K(111.40, -4.0, 'sBrace', { e: 'o' }), K(112.40, -4.0, 'sTwist'), K(113.4, -4.0, 'sCore'),
  K(120.40, -4.0, 'sCore'), K(121.00, -4.0, 'sRaiseLeft'), K(126.40, -4.0, 'sRaiseLeft'), K(126.60, -4.0, 'sRaiseLeft', { o: { ex: 3, sp: 2 } }),
  K(129.40, -4.0, 'sRaiseLeft'), K(130.00, -4.0, 'sLowerLeft', { e: 'o' }), K(132.10, -4.0, 'sLowerLeft'), K(132.25, -4.2, 'sBrace', { h: 30.2 }),
  // Act 5
  K(134.20, -5.6, 'sThrown', { h: 29 }), K(135.20, -6.6, 'sThrown', { h: 24 }), K(136.30, -7.0, 'sThrown', { h: 18 }), K(137.20, -6.2, 'sThrown', { h: 13.5 }),
  K(138.00, -5.4, 'sLand2', { h: 11.2 }), K(138.40, -5.0, 'sFall', { h: 10.8 }), K(139.20, -4.2, 'sFall', { h: 8.6, e: 'i' }), K(140.00, -2.5, 'sLandHeavy', { gz: 1, h: 0, e: 'i' }),
  K(141.20, -2.5, 'sLieSide'), K(142.60, -2.5, 'sLieSide'), K(143.00, -2.5, 'sTryRise'), K(143.40, -2.5, 'sTryRise', { o: { P: [0, .3] } }), K(143.70, -2.5, 'sLieSide'),
  K(144.60, -2.5, 'sLieSide'), K(145.20, -2.5, 'sRise3'), K(146.00, -2.45, 'sTired'), K(146.20, -2.2, 'sStep'), K(146.80, -1.75, 'sTired'), K(147.20, -1.25, 'sStep'),
  K(147.40, -1.12, 'sPunch', { e: 'o' }), K(147.55, -1.12, 'sPunch'), K(147.95, -1.2, 'sTired'), K(148.40, -1.25, 'sHitCheek', { e: 'o' }), K(148.55, -1.25, 'sHitCheek'),
  K(149.20, -1.0, 'sGrab'), K(150.40, -0.98, 'sGrab'), K(150.80, -1.05, 'sGrab', { o: { sp: 26 } }), K(151.60, -1.0, 'sTired'),
  K(151.80, -0.92, 'sUnderRibs', { e: 'o' }), K(151.95, -0.92, 'sUnderRibs'), K(152.60, -1.0, 'sTired'), K(153.00, -1.08, 'sHitCheek', { e: 'o' }), K(153.20, -1.1, 'sHitCheek'),
  K(153.60, -1.35, 'sTired'), K(154.40, -1.3, 'sFreeze'), K(155.60, -1.3, 'sFreeze'), K(156.40, -1.12, 'sStep'), K(157.20, -1.02, 'sLastHit', { e: 'o' }),
  K(157.30, -1.02, 'sLastHit'), K(157.80, -1.15, 'sBuckle'), K(158.30, -2.1, 'sLie', { e: 'i' }), K(160.00, -2.1, 'sLie'),
], { f: 1 });

// ── Jin-Woo ──
const J_KEYS = prep([
  K(0, 6, 'jStand'), K(2.0, 6, 'jStand'), K(2.40, 6, 'jReverse'), K(3.20, 6.0, 'jPush'), K(4.20, 5.9, 'jPush'),
  K(4.38, 1.4, 'jDash', { e: 'i' }), K(4.54, -3.0, 'jDash'), K(4.60, -3.32, 'jStrikeR', { e: 'o' }), K(4.65, -3.32, 'jStrikeR', { e: 's' }), K(4.80, -3.36, 'jStrikeR'),
  K(5.00, -3.45, 'jSecond'), K(5.60, -3.62, 'jCut', { e: 'o' }), K(6.20, -3.70, 'jCross'), K(6.80, -3.75, 'jThighBlock'), K(7.05, -3.75, 'jCross'),
  K(7.40, -3.80, 'jElbow', { e: 'o' }), K(7.47, -3.80, 'jElbow', { e: 's' }), K(8.20, -3.9, 'jStance'), K(9.60, -3.9, 'jStance'),
  K(10.40, -4.6, 'jCircle', { z: 1.6 }), K(11.40, -5.6, 'jCircle', { z: 1.2 }), K(12.20, -6.1, 'jThrust', { z: 0.6, e: 'i' }), K(12.70, -6.32, 'jThrust', { z: 0.3 }),
  K(13.10, -6.15, 'jGrabbed', { z: 0.2 }), K(13.65, -6.12, 'jGrabbed'), K(13.80, -6.02, 'jPommeled', { e: 'o' }), K(13.87, -6.02, 'jPommeled', { e: 's' }),
  K(14.40, -4.6, 'jStance', { z: 0 }), K(15.30, -4.5, 'jStance'), K(15.55, -5.2, 'jLowSwing', { z: 0.8 }), K(15.80, -5.9, 'jLowSwing', { z: 0.6 }),
  K(16.50, -4.4, 'jArcs2', { z: 0.2 }), K(16.85, -4.4, 'jArcs'), K(17.20, -4.4, 'jArcs2', { z: 0 }), K(17.45, -4.3, 'jStance'), K(18.40, -4.3, 'jStance'),
  K(19.20, -4.6, 'jHook'), K(19.90, -4.5, 'jHook'), K(20.30, -4.3, 'jKneePalm', { e: 'o' }), K(20.50, -4.2, 'jKneePalm'), K(21.40, -3.0, 'jStance'),
  K(22.30, -2.4, 'jStance'), K(23.00, -2.4, 'jGrip'), K(23.80, -2.4, 'jStance', { o: { hd: 6 } }), K(24.60, -2.4, 'jPalmOpen', { o: { hd: -4 } }),
  // Act 2
  K(25.60, -2.4, 'jPalmOpen'), K(26.40, -2.4, 'jClench', { e: 'o' }), K(27.00, -2.3, 'jHoldRock'), K(28.40, -2.3, 'jHoldRock'),
  K(29.50, -1.5, 'jCommand'), K(32.40, -1.4, 'jCommand'), K(33.30, -1.2, 'jStance'), K(37.80, -0.8, 'jStance'),
  K(38.40, -0.6, 'jShockHit', { e: 'o' }), K(38.60, -0.5, 'jShockHit'), K(39.40, 1.6, 'jJumpBack', { h: 0.8 }), K(39.90, 2.2, 'jStance', { h: 0, e: 'i' }),
  K(41.80, 2.2, 'jHoldRock'), K(42.40, 2.2, 'jHoldRock'), K(43.10, 2.4, 'jStance'), K(44.20, 3.2, 'jStance'), K(45.20, 4.5, 'jStance'),
  K(46.20, 5.6, 'jRun'), K(46.80, 6.9, 'jRun', { z: -0.2 }), K(47.20, 7.6, 'jBurned', { z: -0.4, e: 'o' }), K(48.40, 7.6, 'jCover'),
  K(50.00, 7.6, 'jCover'), K(50.40, 7.6, 'jEvaluate'), K(52.40, 7.6, 'jStance'),
  // Act 3
  K(55.80, 7.6, 'jCommand'), K(57.00, 7.4, 'jStance'), K(63.40, 7.0, 'jStance'), K(67.20, 7.0, 'jStance'), K(67.60, 6.6, 'jCommand'),
  K(68.20, 6.0, 'jRun'), K(68.80, 1.6, 'jRun', { z: 1.3, e: 'i' }), K(69.20, 0.9, 'jRun', { z: 1.2 }), K(69.40, 0.8, 'jArmBurn', { e: 'o' }),
  K(70.40, 1.6, 'jStance', { z: 1.0 }), K(71.20, 1.9, 'jStance', { z: 0.8 }), K(71.80, 2.0, 'jCommand', { z: 0.6 }), K(73.40, 2.2, 'jCommand', { z: 0.4 }),
  K(74.20, 2.2, 'jStance', { o: { hd: -2 } }), K(75.40, 2.2, 'jStance'), K(75.60, 2.2, 'jIllusion'), K(76.90, 2.2, 'jIllusion'),
  K(77.00, 2.3, 'jCut', { e: 'o' }), K(77.40, 2.4, 'jIllusion'), K(78.00, 2.4, 'jBloodlust', { e: 'o' }), K(79.20, 2.4, 'jStance'),
  K(80.40, 2.4, 'jGesture'), K(81.40, 2.6, 'jStance'), K(84.80, 2.6, 'jStance'), K(85.20, 1.4, 'jLeap', { h: 0.9 }), K(85.80, 0.1, 'jKicked', { h: 0.6, e: 'o' }),
  K(86.40, 1.6, 'jKicked', { h: 1.0 }), K(87.00, 4.4, 'jLand2', { h: 0, e: 'i' }), K(88.20, 4.4, 'jLand2'), K(89.40, 4.4, 'jStraighten'),
  // Act 4
  K(92.00, 4.4, 'jStraighten'), K(94.00, 4.4, 'jStance'), K(95.40, 4.2, 'jStance'), K(95.70, 2.4, 'jDash'), K(96.00, 0.5, 'jDash'),
  K(96.30, 0.3, 'jStance'), K(97.00, 0.4, 'jStance', { o: { hd: 8 } }), K(97.60, 0.55, 'jStance', { f: -1 }), K(98.20, 0.7, 'jElbowBack', { e: 'o' }),
  K(98.40, 0.8, 'jElbowBack'), K(99.20, 4.0, 'jJumpBack', { h: 0.7 }), K(99.70, 5.0, 'jStance', { h: 0, e: 'i' }), K(102.80, 5.0, 'jStance'),
  K(103.20, 5.0, 'jSummonBig'), K(104.60, 5.4, 'jSummonBig'), K(105.40, 6.0, 'jStance'), K(107.30, 6.0, 'jStance'),
  K(107.40, 6.3, 'jKicked', { e: 'o' }), K(107.90, 7.0, 'jLand2'), K(109.20, 7.0, 'jStraighten'), K(110.20, 6.6, 'jRun'),
  K(111.20, 2.6, 'jLeap', { h: 4.5 }), K(112.40, 1.4, 'jLeap', { h: 8.0 }), K(114.10, 1.2, 'jLeap', { h: 9.0 }), K(114.20, 1.4, 'jKicked', { h: 9.0, e: 'o' }),
  K(114.60, 3.6, 'jKicked', { h: 6.5 }), K(115.30, 7.2, 'jLand2', { h: 0, e: 'i' }), K(116.00, 8.5, 'jFormation'), K(119.20, 8.8, 'jFormation'),
  K(119.40, 9.0, 'jKicked', { e: 'o', o: { sp: -20 } }), K(120.0, 9.5, 'jStraighten'), K(121.2, 9.5, 'jStance'), K(124.20, 9.5, 'jStance', { o: { hd: -12 } }),
  K(125.20, 9.0, 'jWedge'), K(125.80, 8.9, 'jStrain', { e: 'o' }), K(126.60, 8.9, 'jWedge'), K(130.00, 8.9, 'jWedge'),
  // Act 5
  K(130.80, 0.1, 'jWedge', { h: 23.6, e: 'i' }), K(132.10, -0.1, 'jWedge', { h: 23.9 }), K(132.30, 0.3, 'jKicked', { h: 24.0 }),
  K(134.20, 4.0, 'jKicked', { h: 22.0 }), K(135.20, 5.4, 'jKicked', { h: 20 }), K(136.30, 6.4, 'jKicked', { h: 16.5 }), K(137.20, 5.8, 'jKicked', { h: 13.2 }),
  K(138.00, 5.0, 'jLand2', { h: 11.0 }), K(138.40, 4.6, 'jFall', { h: 10.6 }), K(139.20, 3.6, 'jFall', { h: 8.4, e: 'i' }), K(140.00, 1.5, 'sLandHeavy', { gz: 1, h: 0, e: 'i' }),
  K(141.20, 1.5, 'sLieSide'), K(143.60, 1.5, 'sLieSide'), K(144.00, 1.5, 'jPullHand'), K(144.60, 1.5, 'jPullHand', { o: { R: [.44, .16] } }), K(145.20, 1.5, 'sRise3'),
  K(146.00, 1.45, 'sTired'), K(146.20, 1.2, 'sStep'), K(146.80, 0.75, 'sTired'), K(147.20, 0.3, 'sTired'),
  K(147.40, 0.25, 'sHitCheek', { e: 'o', o: { hd: 18, sp: 28 } }), K(147.60, 0.3, 'sTired'), K(148.40, 0.1, 'sPunch', { e: 'o', o: { R: [.32, .74] } }), K(148.55, 0.1, 'sPunch', { o: { R: [.32, .74] } }),
  K(149.20, 0.0, 'sGrab'), K(150.40, -0.02, 'sGrab', { o: { sp: 30, P: [.08, .43] } }), K(150.80, 0.12, 'sGrab', { o: { fL: [.30, .035], sp: 6 } }), K(151.60, 0.0, 'sTired'),
  K(151.80, 0.1, 'sHitCheek', { e: 'o', o: { hd: 20, sp: 30 } }), K(152.20, 0.05, 'sTired'), K(153.00, -0.02, 'sPunch', { e: 'o', o: { R: [.16, .76] } }), K(153.20, 0.0, 'sPunch', { o: { R: [.16, .76] } }),
  K(153.60, 0.3, 'sTired'), K(155.60, 0.3, 'sTired', { o: { hd: 16 } }), K(156.40, 0.12, 'sStep'), K(157.20, 0.02, 'sLastHit', { e: 'o' }), K(157.30, 0.02, 'sLastHit'),
  K(157.80, 0.15, 'sBuckle'), K(158.30, 1.1, 'sLie', { e: 'i' }), K(160.00, 1.1, 'sLie'),
], { f: -1 });

// ── Igris ──
const IG_KEYS = prep([
  K(30.70, -0.2, 'igRise', { z: -0.9, a: 0 }), K(30.80, -0.2, 'igRise', { a: 0.2 }), K(31.60, -0.2, 'igLow', { a: 1 }), K(33.30, -0.4, 'igLow'),
  K(34.20, -5.4, 'igRaise', { z: -0.4, e: 'io' }), K(35.40, -6.4, 'igStrike', { e: 'i' }), K(35.47, -6.4, 'igStrike', { e: 's' }), K(36.20, -6.6, 'igPress'),
  K(37.80, -5.6, 'igLow', { z: -0.8 }), K(38.70, -5.6, 'igBrace'), K(40.40, -5.4, 'igBrace'), K(41.80, -10.8, 'igRun', { z: -2.4, f: 1 }),
  K(42.40, -11.0, 'igLow'), K(43.10, -9.4, 'igRaise', { z: -1.0 }), K(43.70, -7.4, 'igStrike', { z: 0.2, e: 'i' }), K(44.40, -7.0, 'igPress'),
  K(46.20, -5.5, 'igLow'), K(47.60, -3.5, 'igRun', { z: -4.2 }), K(49.00, 3.5, 'igRun', { z: -4.8 }), K(50.40, 9.6, 'igLow', { z: -3.6, f: -1 }),
  K(90.00, 9.6, 'igLow'), K(103.20, 12.0, 'igLow', { z: -1.0 }), K(116.00, 11.0, 'igAxis', { z: 0 }), K(125.20, 11.0, 'igAxis'), K(127.20, 11.0, 'igAxis'),
  K(130.80, 2.4, 'igAxis', { h: 18, e: 'i' }), K(132.00, 1.8, 'igAxis', { h: 19, a: 0.6 }), K(133.0, 2.0, 'igAxis', { h: 19, a: 0 }),
], { f: -1, a: 1 });

// ── Beru ──
const BE_KEYS = prep([
  K(54.60, 9.4, 'beRise', { z: -0.8, a: 0 }), K(55.80, 9.3, 'beRise', { a: 0.25 }), K(56.20, 9.1, 'beCrouch', { a: 1 }), K(56.40, 8.8, 'beLeap1', { e: 'i' }),
  K(56.70, 4.0, 'beLeap2', { h: 3.2, e: 'o' }), K(56.95, 0.3, 'beLeap3', { h: 0.8, e: 'i' }), K(57.00, -0.15, 'beClaw', { h: 0, e: 'o' }), K(57.45, -0.6, 'beClaw'),
  K(58.20, 0.9, 'beIdle', { z: -0.4 }), K(59.40, -0.6, 'beRun', { z: -2.6, f: 1 }), K(60.00, -3.4, 'beRun', { z: -1.6 }), K(60.20, -3.6, 'beClaw', { z: -1.0, e: 'o' }),
  K(60.80, -4.0, 'beIdle', { z: -0.8 }), K(61.40, -3.4, 'beClaw', { z: -0.4, e: 'o' }), K(62.20, -4.6, 'beBrake', { z: -0.4 }),
  K(62.80, -2.4, 'beRun', { z: -2.4 }), K(63.20, 1.6, 'beRun', { z: -1.0, f: -1 }), K(63.40, 0.6, 'beClaw', { z: -0.6, e: 'o' }), K(64.20, 0.4, 'beBrake', { z: -0.4 }),
  K(65.20, 0.5, 'beBurn'), K(66.40, 0.5, 'beBurn', { a: 1 }), K(66.80, 0.5, 'beBurn', { a: 0 }),
  K(67.60, 3.0, 'beRise', { z: -1.5, a: 0, e: 's' }), K(68.20, 3.0, 'beCrouch', { a: 1 }), K(70.10, 3.0, 'beCrouch'), K(70.40, -1.0, 'beLeap2', { h: 3.0, z: -1.0 }),
  K(70.80, -3.6, 'beClaw', { h: 0, z: 0.5, f: 1, e: 'i' }), K(71.20, -3.6, 'beBurn', { z: 0.7 }), K(71.40, -3.6, 'beBurn', { a: 0 }),
  K(71.80, -6.4, 'beRise', { z: -1.6, a: 0, e: 's' }), K(72.70, -6.4, 'beCrouch', { a: 1 }), K(73.40, -6.2, 'beCrouch'), K(73.80, -1.0, 'beLeap2', { h: 4.0, z: -2.6, f: -1 }),
  K(74.20, 4.6, 'beIdle', { h: 0, z: -1.6, e: 'i' }), K(80.40, 4.6, 'beIdle'), K(81.00, 0.2, 'beLeap2', { h: 2.4, z: -1.4 }), K(81.40, -2.4, 'beGround', { h: 0, z: -1.2, e: 'i' }),
  K(83.00, -2.4, 'beGround'), K(84.00, 2.6, 'beRun', { z: -1.6 }), K(85.20, 5.2, 'beIdle', { z: -1.5 }),
  K(95.40, 5.4, 'beRun', { z: 1.2 }), K(96.00, 1.2, 'beRun', { z: 1.5 }), K(96.60, 0.8, 'beBrake', { z: 1.4 }), K(98.40, 1.6, 'beIdle', { z: 1.2 }),
  K(99.20, 6.4, 'beIdle', { z: 0.6 }), K(110.20, 7.0, 'beRun', { z: 0.4 }), K(110.90, 3.0, 'beLeap2', { h: 12 }), K(111.40, -0.4, 'beClaw', { h: 23.5, z: 0.5, e: 'o' }),
  K(112.40, 0.8, 'beBurn', { h: 21 }), K(113.20, 4.0, 'beLeap2', { h: 8 }), K(114.00, 6.4, 'beIdle', { h: 0, e: 'i' }), K(124.80, 7.4, 'beIdle', { z: 0.5 }),
  K(125.20, 7.4, 'beTip', { h: 0.6 }), K(130.00, 7.4, 'beTip', { h: 0.6 }), K(130.80, -1.2, 'beTip', { h: 24.6, e: 'i' }), K(132.10, -1.45, 'beTip', { h: 24.9 }),
  K(133.20, -0.4, 'beBurn', { h: 24 }), K(135.20, 1.0, 'beBurn', { h: 22, a: 0.7 }), K(135.90, 1.2, 'beBurn', { h: 21, a: 0 }),
], { f: -1, a: 1 });

// ── Tank & Iron (act 4) ──
const TANK_KEYS = prep([K(103.0, 9.0, 'stand', { z: 1.6, a: 0 }), K(103.8, 9.0, 'stand', { a: 1 }), K(107.6, 10.4, 'stand', { z: 2.4 }), K(108.4, 12.0, 'stand', { z: 3.0 }),
  K(116.0, 10.4, 'stand', { z: 3.2 }), K(127.2, 10.4, 'stand'), K(130.8, 4.0, 'stand', { h: 14, z: 2.0, e: 'i' }), K(132.0, 3.0, 'stand', { h: 16, a: 0.5 }), K(132.6, 3.0, 'stand', { h: 16, a: 0 })], { f: -1, a: 1 });
const IRON_KEYS = prep([K(103.0, 7.6, 'irStand', { z: -0.4, a: 0 }), K(103.8, 7.6, 'irStand', { a: 1 }), K(107.3, 7.8, 'irBrace', { z: -0.2 }), K(108.2, 8.2, 'irBrace'),
  K(116.0, 7.2, 'irBrace', { z: 0.8 }), K(127.2, 7.2, 'irBrace'), K(130.8, 1.0, 'irBrace', { h: 20, z: 0.5, e: 'i' }), K(132.0, 0.6, 'irBrace', { h: 21, a: 0.5 }), K(132.4, 0.6, 'irBrace', { h: 21, a: 0 })], { f: -1, a: 1 });

export const ACTOR_DEFS = {
  sasuke: { H: 1.72, keys: S_KEYS, from: 0, to: 160 },
  jinwoo: { H: 1.83, keys: J_KEYS, from: 0, to: 160 },
  igris: { H: 2.10, keys: IG_KEYS, from: 30.7, to: 133.0 },
  beru: { H: 2.35, keys: BE_KEYS, from: 54.6, to: 135.9 },
  tank: { H: 1.5, keys: TANK_KEYS, from: 103.0, to: 132.6 },
  iron: { H: 2.2, keys: IRON_KEYS, from: 103.0, to: 132.4 },
};

// ── Sampling ──
export const ease = {
  l: (u) => u,
  io: (u) => u * u * (3 - 2 * u),
  i: (u) => u * u,
  o: (u) => 1 - (1 - u) * (1 - u),
  s: (u) => (u < 1 ? 0 : 1),
};
const lerp = (a, b, u) => a + (b - a) * u;
const lerp2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];

function poseOf(k) {
  const base = POSES[k.pose] || POSES.stand;
  return k.o ? { ...base, ...k.o } : base;
}
export function blendPose(a, b, u) {
  const r = {};
  for (const key in a) {
    const va = a[key], vb = b[key] ?? va;
    r[key] = Array.isArray(va) ? lerp2(va, vb, u) : lerp(va, vb, u);
  }
  return r;
}

function findSeg(keys, t) {
  let lo = 0, hi = keys.length - 1;
  if (t <= keys[0].t) return [0, 0];
  if (t >= keys[hi].t) return [hi, hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (keys[m].t <= t) lo = m; else hi = m; }
  return [lo, hi];
}

export function sampleTrack(def, t) {
  const keys = def.keys;
  const [i0, i1] = findSeg(keys, t);
  const k0 = keys[i0], k1 = keys[i1];
  let u = i0 === i1 ? 0 : (t - k0.t) / (k1.t - k0.t);
  const e = ease[k1.e || 'io'] || ease.io;
  const ue = e(Math.max(0, Math.min(1, u)));
  const pose = i0 === i1 ? poseOf(k0) : blendPose(poseOf(k0), poseOf(k1), ue);
  const xe = k1.e === 'i' || k1.e === 'o' || k1.e === 's' || k1.e === 'l' ? ue : ease.io(u);
  return {
    x: lerp(k0.x, k1.x, xe), z: lerp(k0.z, k1.z, xe), h: lerp(k0.h, k1.h, xe),
    f: u < 0.5 ? k0.f : k1.f, a: lerp(k0.a, k1.a, ue), pose,
    gz: k1.gz && u > 0 ? 1 : k0.gz, // gz: snap to the crater ground at landing
  };
}

// ── World ground (height field; changes only at authored events) ──
export const CRATER = { x: -0.5, z: 0, R: 22, D: 7 };
export function craterDepth(t) {
  if (t < 133.0) return 0;
  const u = Math.min(1, (t - 133.0) / 3.6);
  return CRATER.D * (u * u * (3 - 2 * u));
}
export function craterProfile(r, depth) {
  if (depth <= 0 || r >= CRATER.R) return 0;
  const q = r / CRATER.R;
  const bowl = -depth * Math.pow(1 - q * q, 1.3);
  const trough = -0.9 * (depth / CRATER.D) * Math.exp(-((r / 2.4) ** 2));
  const rim = 0;
  return bowl + trough + rim;
}
export function groundY(x, z, t) {
  let y = 0;
  if (t >= 57.0) { const r = Math.hypot(x + 1.4, z - 0.3); if (r < 2) y -= 0.45 * (1 - (r / 2) ** 2) * Math.min(1, (t - 57) / 0.15); }
  const d = craterDepth(t);
  if (d > 0) y = Math.min(y, craterProfile(Math.hypot(x - CRATER.x, (z - CRATER.z) * 1.15), d));
  return y;
}
// Slab under Sasuke tilts 82.3–84.2 (acts as local ground)
export function slabTilt(t) { if (t < 82.3) return 0; return -9 * Math.min(1, (t - 82.3) / 1.9); }

const ACTOR_CACHE = new Map();
export function sampleActor(id, t) {
  const def = ACTOR_DEFS[id];
  const s = sampleTrack(def, t);
  const y = groundY(s.x, s.z, t) + s.h;
  return { id, H: def.H, x: s.x, y, z: s.z, h: s.h, f: s.f, a: s.a, pose: s.pose, visible: t >= def.from && t <= def.to && s.a > 0.001 };
}
export function velocity(id, t) {
  const a = sampleActor(id, t), b = sampleActor(id, Math.max(0, t - 1 / 30));
  return [(a.x - b.x) * 30, (a.y - b.y) * 30, (a.z - b.z) * 30];
}

// ── Props ──
const ROCK_SRC = [-4.8, 0, -4.4];
// telekinesis fragments: hover 25.6–26.1, r1 straight at S, r2 blocks retreat, r3 held until 44.2
export function rockFragment(i, t) {
  const sizes = [1.4, 1.0, 0.6];
  const hover = [[-4.6, 2.2, -3.9], [-5.6, 1.6, -4.6], [-3.8, 1.3, -4.2]];
  const size = sizes[i];
  if (t < 25.6) return { visible: false };
  const src = [ROCK_SRC[0] + (i - 1) * 0.9, 0.2, ROCK_SRC[2]];
  const h = hover[i];
  let pos, spin = 0, visible = true, broken = false;
  if (t < 26.1) { const u = ease.o((t - 25.6) / 0.5); pos = [lerp(src[0], h[0], u), lerp(src[1], h[1], u), lerp(src[2], h[2], u)]; }
  else if (i === 0) {
    if (t < 26.4) pos = h.slice();
    else if (t < 28.0) { const u = ease.i((t - 26.4) / 1.6); pos = [lerp(h[0], -7.7, u), lerp(h[1], 1.45, u), lerp(h[2], 0.05, u)]; spin = (t - 26.4) * 4; }
    else { visible = false; broken = true; pos = [-7.7, 1.45, 0.05]; }
  } else if (i === 1) {
    if (t < 26.6) pos = h.slice();
    else if (t < 27.25) { const u = (t - 26.6) / 0.65; pos = [lerp(h[0], -9.3, u), h[1] + 1.2 * Math.sin(u * Math.PI) - u * (h[1] - 0.5), lerp(h[2], 1.4, u)]; spin = u * 5; }
    else pos = [-9.3, 0.5, 1.4];
  } else {
    if (t < 41.8) pos = [h[0], h[1] + 0.05 * Math.sin(t * 2.1), h[2]];
    else if (t < 42.4) { const u = ease.io((t - 41.8) / 0.6); pos = [lerp(h[0], -4.9, u), lerp(h[1], 1.5, u), lerp(h[2], 0.6, u)]; }
    else if (t < 44.2) pos = [-4.9, 1.5 + 0.04 * Math.sin(t * 3), 0.6];
    else if (t < 44.7) { const u = ease.i((t - 44.2) / 0.5); pos = [-4.9, lerp(1.5, 0.3, u), 0.6]; }
    else pos = [-4.9, 0.3, 0.6];
  }
  return { visible, broken, pos, size, spin, held: (i === 2 && t < 44.2) || (t < 26.4 + i * 0.2 && t >= 25.6) };
}

// chitin chunk used by the Rinnegan swap (visible from Beru's first destruction)
export function chitinChunk(t) {
  if (t < 66.4 || t > 133.1) return null;
  if (t < 96.0) return { pos: [1.9, 0.18, -5.8] };
  return { pos: [-3.4, 0.18, 0] };
}

// Dropped weapons (141.20): authored trajectories into known final positions
export const WEAPON_REST = { katana: [-3.25, 0.0, 0.5, -8], kasaka: [2.2, 0.0, 0.55, 168], demon: [2.75, 0.0, -0.3, 200] };

// ── Shadow army: 92 infantry logical ids (12 in act 2, 80 in act 4) ──
function h01(i, k) { let x = Math.imul(i * 374761393 + k * 668265263, 1274126177); x ^= x >>> 13; x = Math.imul(x, 1103515245); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
export function infantry(i, t) {
  if (i < 12) {
    if (t < 32.2 || t > 38.95) return null;
    const side = i < 6 ? -1 : 1, j = i % 6;
    // two flanks beside and behind Sasuke (never between him and the camera), both inside Nagashi's 6 m radius
    const start = [lerp(-15, 4, h01(i, 1)), 0, -lerp(3.5, 7, h01(i, 2))];
    const flank = [(side < 0 ? -11.6 : -4.4) + (j - 2.5) * 0.75, 0, -(1.6 + (j % 3) * 0.75)];
    const rise = Math.min(1, Math.max(0, (t - 32.4 - j * 0.08) / 0.6));
    let pos = start, pose = 'igRise', alpha = rise;
    if (t > 33.3) { const u = ease.io(Math.min(1, (t - 33.3) / 1.4)); pos = [lerp(start[0], flank[0], u), 0, lerp(start[2], flank[2], u)]; pose = u < 1 ? 'igRun' : 'igLow'; }
    if (t > 38.4) alpha = Math.max(0, 1 - (t - 38.4 - j * 0.03) / 0.3);
    return { pos, f: pos[0] < -8.5 ? 1 : -1, pose, a: alpha, group: 'A' };
  }
  const k = i - 12; // 0..79
  if (t < 103.1) return null;
  const lostWave = k < 16, outer = k >= 16 && k < 56;
  if (lostWave && t > 107.9) return null;
  if (outer && t > 132.4) return null;
  if (t > 135.6) return null;
  const spawn = [lerp(8, 24, h01(i, 3)), 0, lerp(-6, 4, h01(i, 4))];
  const row = k % 3, col = Math.floor(k / 3);
  const ech = [9.5 + row * 3.2 + (col % 9) * 0.0, 0, -4.2 + (col % 9) * 1.05 + row * 0.35];
  let pos = spawn, pose = 'igLow', a = Math.min(1, Math.max(0, (t - 103.2 - h01(i, 5) * 0.8) / 0.5));
  if (lostWave && t > 107.2) a = Math.max(0, 1 - (t - 107.4) / 0.4);
  if (t > 116.0) { const u = ease.io(Math.min(1, (t - 116.0) / 1.6)); pos = [lerp(spawn[0], ech[0], u), 0, lerp(spawn[2], ech[2], u)]; pose = u < 1 ? 'igRun' : 'igAxis'; }
  if (t > 127.2) {
    // wedge: accelerate along the diagonal up toward the Susanoo seam
    const u = ease.i(Math.min(1, (t - 127.2) / 3.6));
    const lane = (h01(i, 6) - 0.5) * 2;
    const target = [-1.2 + 1.4 * (1 - u) + Math.abs(lane) * 3 * (1 - u), 24.5 * u + Math.abs(lane) * 1.5, lane * 2.2 * (1 - u * 0.7)];
    pos = [lerp(ech[0], target[0], u), lerp(0, target[1], u), lerp(ech[2], target[2], u)];
    pose = 'igRun';
  }
  if (outer && t > 131.95) a = Math.max(0, 1 - (t - 132.0) / 0.3);
  if (t > 135.2) a = Math.max(0, 1 - (t - 135.2) / 0.3);
  return { pos, f: -1, pose, a, group: 'B' };
}

// Susanoo parameters: ribs (58.2–90) and the complete form (100.8–135.2)
export function susanooState(t) {
  const out = { ribs: 0, ribsThin: 0, full: 0, stage: 0, swordA: -55, swordLift: 0, crack: 0, turn: 0, palm: 0, shield: 0, wings: 0, alpha: 0 };
  if (t >= 58.2 && t < 90.0) { out.ribs = Math.min(1, (t - 58.2) / 0.4); out.ribsThin = t > 88.2 ? (t - 88.2) / 1.8 : 0; out.alpha = 1 - out.ribsThin * 0.85; }
  if (t >= 100.8 && t < 136.4) {
    out.full = 1;
    // build stages 100.8 spine → 101.6 chest/shoulders → 102.5 armor/head → 104.2 legs → 104.8 wings
    out.stage = t < 101.6 ? 0.2 * (t - 100.8) / 0.8 : t < 102.5 ? 0.2 + 0.25 * (t - 101.6) / 0.9 : t < 104.2 ? 0.45 + 0.3 * (t - 102.5) / 1.7 : t < 104.8 ? 0.75 + 0.15 * (t - 104.2) / 0.6 : Math.min(1, 0.9 + (t - 104.8) / 0.6 * 0.1);
    out.wings = t < 104.8 ? 0 : Math.min(1, (t - 104.8) / 0.6);
    // sword: rest → raise 105.4 → diagonal strike 106.4 → recover; shield from 121.0
    const sw = [[104.8, -55], [105.4, 115], [106.2, 120], [106.4, -35], [108.6, -40], [109.6, -55], [120.4, -55], [121.0, 82], [130.0, 82], [132.1, 82]];
    out.swordA = keyed(sw, t);
    out.turn = keyed([[112.2, 0], [112.4, 1], [113.6, 1], [114.6, 0]], t);
    out.palm = keyed([[113.6, 0], [114.2, 1], [114.7, 1], [115.4, 0]], t);
    out.crack = t < 111.4 ? 0 : t < 132.1 ? 0.25 : Math.min(1, 0.25 + (t - 132.1) / 3.1);
    out.alpha = t < 135.2 ? 1 : Math.max(0, 1 - (t - 135.2) / 1.0);
  }
  return out;
}
export function keyed(pairs, t) {
  if (t <= pairs[0][0]) return pairs[0][1];
  for (let i = 1; i < pairs.length; i++) if (t <= pairs[i][0]) { const [t0, v0] = pairs[i - 1], [t1, v1] = pairs[i]; return lerp(v0, v1, ease.io((t - t0) / (t1 - t0))); }
  return pairs[pairs.length - 1][1];
}
export const SUSANOO = { x: -4.0, z: -0.6, H: 48, socket: [-4.0, 30, 0], seam: [-0.9, 25.0, 0.4] };

// Kirin: forms 121–124.2 in the storm, released 130.0, micro-moment 130.8–132.1, impact F7926
export function kirinState(t) {
  if (t < 121.0 || t > 134.0) return null;
  const form = Math.min(1, (t - 121.0) / 3.2);
  const head = Math.min(1, Math.max(0, (t - 123.0) / 1.2));
  let strike = 0;
  if (t >= 130.0) strike = t < 130.8 ? 0.55 * ease.i((t - 130.0) / 0.8) : t < 132.1 ? 0.55 + 0.45 * ((t - 130.8) / 1.3) : 1;
  const fade = t < 132.1 ? 1 : Math.max(0, 1 - (t - 132.1) / 1.6);
  return { form, head, strike, fade, from: [-18, 70, -6], to: [SUSANOO.seam[0] - 0.5, SUSANOO.seam[1], 0.4] };
}

export function mid(t) { const a = sampleActor('sasuke', t), b = sampleActor('jinwoo', t); return [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]; }

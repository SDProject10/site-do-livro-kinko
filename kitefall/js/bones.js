// joint: [parent, x, y, z] in the bind pose (arms out, facing +z)
export const J = {
  hips: [null, 0, 0.98, 0], spine: ['hips', 0, 1.1, 0], chest: ['spine', 0, 1.27, 0], neck: ['chest', 0, 1.5, -0.01], head: ['neck', 0, 1.59, 0.01],
  uaL: ['chest', 0.175, 1.435, -0.01], faL: ['uaL', 0.455, 1.435, -0.01], haL: ['faL', 0.7, 1.435, -0.01], fiL: ['haL', 0.784, 1.431, 0], fjL: ['fiL', 0.824, 1.43, 0], tbL: ['haL', 0.732, 1.422, 0.034],
  uaR: ['chest', -0.175, 1.435, -0.01], faR: ['uaR', -0.455, 1.435, -0.01], haR: ['faR', -0.7, 1.435, -0.01], fiR: ['haR', -0.784, 1.431, 0], fjR: ['fiR', -0.824, 1.43, 0], tbR: ['haR', -0.732, 1.422, 0.034],
  thL: ['hips', 0.1, 0.93, 0], shL: ['thL', 0.105, 0.5, 0.01], ftL: ['shL', 0.105, 0.09, -0.015],
  thR: ['hips', -0.1, 0.93, 0], shR: ['thR', -0.105, 0.5, 0.01], ftR: ['shR', -0.105, 0.09, -0.015],
};
export const NAMES = Object.keys(J);

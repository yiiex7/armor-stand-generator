window.ARMOR_STAND_DATA = (() => {
  'use strict';

  const bones = ['head', 'body', 'leftarm', 'rightarm', 'leftleg', 'rightleg'];

  const labels = {
    head: 'Head',
    body: 'Body',
    leftarm: 'L.Arm',
    rightarm: 'R.Arm',
    leftleg: 'L.Leg',
    rightleg: 'R.Leg'
  };

  const wiggle = {
    loop: true,
    bones: {
      baseplate: {
        rotation: [0, 'math.sin((variable.armor_stand.hurt_time - query.frame_alpha) * 120) * 3', 0]
      }
    }
  };

  const vanillaPoses = [
    { key: 'default_pose',   label: 'Default',   bones: { body: [0, 0, 0],   head: [0, 0, 0],    leftarm: [-10, 0, -10],  rightarm: [-15, 0, 10],   leftleg: [-1, 0, -1],     rightleg: [1, 0, 1] } },
    { key: 'no_pose',        label: 'No Pose',   bones: { body: [0, 0, 0],   head: [0, 0, 0],    leftarm: [0, 0, 0],      rightarm: [0, 0, 0],      leftleg: [0, 0, 0],       rightleg: [0, 0, 0] } },
    { key: 'solemn_pose',    label: 'Solemn',    bones: { body: [0, 0, 2],   head: [15, 0, 0],   leftarm: [-30, 15, 15],  rightarm: [-60, -20, -10],leftleg: [-1, 0, -1],     rightleg: [1, 0, 1] } },
    { key: 'athena_pose',    label: 'Athena',    bones: { body: [0, 0, 0],   head: [-5, 0, 0],   leftarm: [10, 0, -5],    rightarm: [-60, 20, -10], leftleg: [-3, -3, -3],    rightleg: [3, 3, 3] } },
    { key: 'brandish_pose',  label: 'Brandish',  bones: { body: [0, 0, -2],  head: [-15, 0, 0],  leftarm: [20, 0, -10],   rightarm: [-110, 50, 0],  leftleg: [5, -3, -3],     rightleg: [-5, 3, 3] } },
    { key: 'honor_pose',     label: 'Honor',     bones: { body: [0, 0, 0],   head: [-15, 0, 0],  leftarm: [-110, 35, 0],  rightarm: [-110, -35, 0], leftleg: [5, -3, -3],     rightleg: [-5, 3, 3] } },
    { key: 'entertain_pose', label: 'Entertain', bones: { body: [0, 0, 0],   head: [-15, 0, 0],  leftarm: [-110, -35, 0], rightarm: [-110, 35, 0],  leftleg: [5, -3, -3],     rightleg: [-5, 3, 3] } },
    { key: 'salute_pose',    label: 'Salute',    bones: { body: [0, 0, 0],   head: [0, 0, 0],    leftarm: [10, 0, -5],    rightarm: [-70, -40, 0],  leftleg: [-1, 0, -1],     rightleg: [1, 0, 1] } },
    { key: 'riposte_pose',   label: 'Riposte',   bones: { body: [0, 0, 0],   head: [16, 20, 0],  leftarm: [4, 8, 237],    rightarm: [246, 0, 89],   leftleg: [-14, -18, -16], rightleg: [8, 20, 4] } },
    { key: 'zombie_pose',    label: 'Zombie',    bones: { body: [0, 0, 0],   head: [0, 0, 0],    leftarm: [-90, 0, 0],    rightarm: [-90, 0, 0],    leftleg: [0, 0, 0],       rightleg: [0, 0, 0] } },
    { key: 'cancan_a_pose',  label: 'Cancan A',  bones: { body: [0, 22, 0],  head: [-5, 18, 0],  leftarm: [8, 0, -114],   rightarm: [0, 84, 111],   leftleg: [-111, 55, 0],   rightleg: [0, 23, -13] } },
    { key: 'cancan_b_pose',  label: 'Cancan B',  bones: { body: [0, -18, 0], head: [-10, -20, 0],leftarm: [0, 0, -112],   rightarm: [8, 90, 111],   leftleg: [0, 0, 13],      rightleg: [-119, -42, 0] } },
    { key: 'hero_pose',      label: 'Hero',      bones: { body: [0, 8, 0],   head: [-4, 67, 0],  leftarm: [16, 32, -8],   rightarm: [-99, 63, 0],   leftleg: [0, -75, -8],    rightleg: [4, 63, 8] } }
  ];

  // One-click presets (all rotations in Bedrock degrees [X, Y, Z])
  const presets = [
    {
      id: 'vanilla',
      name: 'Vanilla',
      bones: null // Signals reset to the active pose slot's vanilla default
    },
    {
      id: 'combat',
      name: 'Combat',
      bones: {
        head: [5, -12, 0],
        body: [10, 15, 0],
        rightarm: [-75, 25, 10],
        leftarm: [-45, -30, -15],
        rightleg: [20, 10, 5],
        leftleg: [-25, -10, -5]
      }
    },
    {
      id: 'sitting',
      name: 'Sitting',
      bones: {
        head: [5, 0, 0],
        body: [0, 0, 0],
        rightarm: [-35, 10, 10],
        leftarm: [-35, -10, -10],
        rightleg: [-85, 12, 5],
        leftleg: [-85, -12, -5]
      }
    },
    {
      id: 'wave',
      name: 'Wave',
      bones: {
        head: [-5, 10, -6],
        body: [0, 0, 2],
        rightarm: [-145, -10, 35],
        leftarm: [10, 0, -12],
        rightleg: [0, 0, 4],
        leftleg: [0, 0, -4]
      }
    },
    {
      id: 'salute',
      name: 'Salute',
      bones: {
        head: [0, 0, 0],
        body: [0, 0, 0],
        rightarm: [-70, -40, 0],
        leftarm: [10, 0, -5],
        rightleg: [-1, 0, -1],
        leftleg: [1, 0, 1]
      }
    },
    {
      id: 'hero',
      name: 'Hero',
      bones: {
        head: [-4, 67, 0],
        body: [0, 8, 0],
        rightarm: [-99, 63, 0],
        leftarm: [16, 32, -8],
        rightleg: [4, 63, 8],
        leftleg: [0, -75, -8]
      }
    },
    {
      id: 'zombie',
      name: 'Zombie',
      bones: {
        head: [0, 0, 0],
        body: [0, 0, 0],
        rightarm: [-90, 0, 0],
        leftarm: [-90, 0, 0],
        rightleg: [0, 0, 0],
        leftleg: [0, 0, 0]
      }
    },
    {
      id: 'tpose',
      name: 'T-Pose',
      bones: {
        head: [0, 0, 0],
        body: [0, 0, 0],
        rightarm: [0, 0, 90],
        leftarm: [0, 0, -90],
        rightleg: [0, 0, 0],
        leftleg: [0, 0, 0]
      }
    }
  ];

  // Build valid Bedrock 1.12.0 humanoid geometry for Steve (Classic) or Alex (Slim)
  function buildStandaloneGeometry(slim) {
    const armW = slim ? 3 : 4;
    const rightArmOriginX = slim ? -7 : -8;
    const armPivotY = slim ? 21.5 : 22;
    const armOriginY = slim ? 11.5 : 12;

    return {
      format_version: '1.12.0',
      'minecraft:geometry': [
        {
          description: {
            identifier: 'geometry.armor_stand',
            texture_width: 64,
            texture_height: 64,
            visible_bounds_width: 2,
            visible_bounds_height: 3.5,
            visible_bounds_offset: [0, 1.25, 0]
          },
          bones: [
            {
              name: 'baseplate',
              pivot: [0, 0, 0],
              cubes: [
                { origin: [-6, 0, -6], size: [12, 1, 12], uv: [0, 32], inflate: -0.5 }
              ]
            },
            {
              name: 'waist',
              parent: 'baseplate',
              pivot: [0, 12, 0]
            },
            {
              name: 'body',
              parent: 'waist',
              pivot: [0, 24, 0],
              cubes: [
                { origin: [-4, 12, -2], size: [8, 12, 4], uv: [16, 16] },
                { origin: [-4, 12, -2], size: [8, 12, 4], uv: [16, 32], inflate: 0.25 }
              ]
            },
            {
              name: 'head',
              parent: 'body',
              pivot: [0, 24, 0],
              cubes: [
                { origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0] },
                { origin: [-4, 24, -4], size: [8, 8, 8], uv: [32, 0], inflate: 0.5 }
              ]
            },
            {
              name: 'rightarm',
              parent: 'body',
              pivot: [-5, armPivotY, 0],
              cubes: [
                { origin: [rightArmOriginX, armOriginY, -2], size: [armW, 12, 4], uv: [40, 16] },
                { origin: [rightArmOriginX, armOriginY, -2], size: [armW, 12, 4], uv: [40, 32], inflate: 0.25 }
              ]
            },
            {
              name: 'rightitem',
              parent: 'rightarm',
              pivot: [-6, 15, 1]
            },
            {
              name: 'leftarm',
              parent: 'body',
              pivot: [5, armPivotY, 0],
              cubes: [
                { origin: [4, armOriginY, -2], size: [armW, 12, 4], uv: [32, 48] },
                { origin: [4, armOriginY, -2], size: [armW, 12, 4], uv: [48, 48], inflate: 0.25 }
              ]
            },
            {
              name: 'leftitem',
              parent: 'leftarm',
              pivot: [6, 15, 1]
            },
            {
              name: 'rightleg',
              parent: 'waist',
              pivot: [-1.9, 12, 0],
              cubes: [
                { origin: [-3.9, 0, -2], size: [4, 12, 4], uv: [0, 16] },
                { origin: [-3.9, 0, -2], size: [4, 12, 4], uv: [0, 32], inflate: 0.25 }
              ]
            },
            {
              name: 'leftleg',
              parent: 'waist',
              pivot: [1.9, 12, 0],
              cubes: [
                { origin: [-0.1, 0, -2], size: [4, 12, 4], uv: [16, 48] },
                { origin: [-0.1, 0, -2], size: [4, 12, 4], uv: [0, 48], inflate: 0.25 }
              ]
            }
          ]
        }
      ]
    };
  }

  // Build valid Bedrock 1.10.0 entity definition with exact matching animation keys
  function buildEntityJson(poseKeys) {
    const animations = {};
    const animateList = [];

    poseKeys.forEach((key, index) => {
      animations[key] = 'animation.armor_stand.' + key;
      const cond = {};
      cond[key] = 'variable.armor_stand.pose_index == ' + index;
      animateList.push(cond);
    });

    animations.wiggle = 'animation.armor_stand.wiggle';
    animateList.push({ wiggle: 'variable.armor_stand.hurt_time > 0' });

    return {
      format_version: '1.10.0',
      'minecraft:client_entity': {
        description: {
          identifier: 'minecraft:armor_stand',
          min_engine_version: '1.8.0',
          materials: {
            default: 'armor_stand'
          },
          textures: {
            default: 'textures/armor_stand/skin'
          },
          geometry: {
            default: 'geometry.armor_stand'
          },
          scripts: {
            initialize: [
              'variable.armor_stand.pose_index = 0;',
              'variable.armor_stand.hurt_time = 0;'
            ],
            animate: animateList
          },
          animations: animations,
          render_controllers: [
            'controller.render.armor_stand'
          ],
          enable_attachables: true
        }
      }
    };
  }

  function buildRenderController() {
    return {
      format_version: '1.8.0',
      render_controllers: {
        'controller.render.armor_stand': {
          geometry: 'Geometry.default',
          materials: [{ '*': 'Material.default' }],
          textures: ['Texture.default']
        }
      }
    };
  }

  return {
    bones,
    labels,
    wiggle,
    vanillaPoses,
    presets,
    buildStandaloneGeometry,
    buildEntityJson,
    buildRenderController
  };
})();

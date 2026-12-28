window.ARMOR_STAND_DATA = {
  bones: ['body', 'head', 'leftarm', 'rightarm', 'leftleg', 'rightleg'],
  labels: {
    head: 'Head',
    body: 'Body',
    rightarm: 'R.Arm',
    leftarm: 'L.Arm',
    rightleg: 'R.Leg',
    leftleg: 'L.Leg'
  },
  shortcuts: ['head', 'body', 'rightarm', 'leftarm', 'rightleg', 'leftleg'],
  wiggle: {
    loop: true,
    bones: {
      baseplate: {
        rotation: [0, 'math.sin((variable.armor_stand.hurt_time - query.frame_alpha) * 120) * 3', 0]
      }
    }
  },
  vanillaPoses: [
    { key: 'default_pose',   bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[-10,0,-10],  rightarm:[-15,0,10],   leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'no_pose',        bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[0,0,0],      rightarm:[0,0,0],      leftleg:[0,0,0],      rightleg:[0,0,0] } },
    { key: 'solemn_pose',    bones: { body:[0,0,2],   head:[15,0,0],   leftarm:[-30,15,15],  rightarm:[-60,-20,-10],leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'athena_pose',    bones: { body:[0,0,0],   head:[-5,0,0],   leftarm:[10,0,-5],    rightarm:[-60,20,-10], leftleg:[-3,-3,-3],   rightleg:[3,3,3] } },
    { key: 'brandish_pose',  bones: { body:[0,0,-2],  head:[-15,0,0],  leftarm:[20,0,-10],   rightarm:[-110,50,0],  leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'honor_pose',     bones: { body:[0,0,0],   head:[-15,0,0],  leftarm:[-110,35,0],  rightarm:[-110,-35,0], leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'entertain_pose', bones: { body:[0,0,0],   head:[-15,0,0],  leftarm:[-110,-35,0], rightarm:[-110,35,0],  leftleg:[5,-3,-3],    rightleg:[-5,3,3] } },
    { key: 'salute_pose',    bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[10,0,-5],    rightarm:[-70,-40,0],  leftleg:[-1,0,-1],    rightleg:[1,0,1] } },
    { key: 'riposte_pose',   bones: { body:[0,0,0],   head:[16,20,0],  leftarm:[4,8,237],    rightarm:[246,0,89],   leftleg:[-14,-18,-16],rightleg:[8,20,4] } },
    { key: 'zombie_pose',    bones: { body:[0,0,0],   head:[0,0,0],    leftarm:[-90,0,0],    rightarm:[-90,0,0],    leftleg:[0,0,0],      rightleg:[0,0,0] } },
    { key: 'cancan_a_pose',  bones: { body:[0,22,0],  head:[-5,18,0],  leftarm:[8,0,-114],   rightarm:[0,84,111],   leftleg:[-111,55,0],  rightleg:[0,23,-13] } },
    { key: 'cancan_b_pose',  bones: { body:[0,-18,0], head:[-10,-20,0],leftarm:[0,0,-112],   rightarm:[8,90,111],   leftleg:[0,0,13],     rightleg:[-119,-42,0] } },
    { key: 'hero_pose',      bones: { body:[0,8,0],   head:[-4,67,0],  leftarm:[16,32,-8],   rightarm:[-99,63,0],   leftleg:[0,-75,-8],   rightleg:[4,63,8] } }
  ]
};

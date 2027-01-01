export const maxScore = 150;
export const attributeTiers = {
  S: ['学术影响', '科研活力', '课程教学', '人才培养', '工程研制', '成果转化'],
  A: ['原创突破', '团队建设', '课堂口碑', '学术服务', '科研资源', '开放共享', '学术著述', '标准制定'],
  B: ['国际交流', '交叉广度', '公共服务', '科普传播'],
};
export const tierOf = Object.fromEntries(Object.entries(attributeTiers).flatMap(([tier, labels]) =>
  labels.map(label => [label, tier])));

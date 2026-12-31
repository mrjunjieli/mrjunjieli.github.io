import data from '../data/paper-details.json';

interface PaperDetails {
  institutions: string[];
  source: string;
  program?: string;
  figure: {alt: string; width: number; height: number} & (
    | {number: string; page: number}
    | {method: string}
    | {demo: string; credit: string}
  );
}

// Keep the full affiliation names searchable, including the partner institutions.
const records: Record<string, PaperDetails> = data;
export function paperDetails(id: string) {
  if (!records[id]) throw new Error('Missing affiliation record for ' + id);
  return records[id];
}

export const shortNames: Record<string, string> = {
  'The Hong Kong Polytechnic University': 'Hong Kong PolyU',
  'The Chinese University of Hong Kong': 'CUHK',
  'The Chinese University of Hong Kong, Shenzhen': 'CUHK-Shenzhen',
  'The University of Hong Kong': 'HKU',
  'National University of Singapore': 'NUS',
  'Nanyang Technological University': 'NTU Singapore',
  'Shenzhen Research Institute of Big Data': 'SRIBD',
  'Shenzhen Institute of Advanced Technology, Chinese Academy of Sciences': 'SIAT, CAS',
  'Korea Advanced Institute of Science and Technology': 'KAIST',
  'Japan Advanced Institute of Science and Technology': 'JAIST',
  'University of Science and Technology Beijing': 'USTB',
  'University of Electronic Science and Technology of China': 'UESTC',
  'Nanjing University of Posts and Telecommunications': 'NJUPT',
  'Huiyan Technology (Tianjin) Co., Ltd.': 'Huiyan Technology',
  'Suzhou Zhiyan Information Technology Co., Ltd.': 'Suzhou Zhiyan',
  'WeNet Open Source Community': 'WeNet',
  'Carnegie Mellon University': 'CMU',
  'The University of Melbourne': 'University of Melbourne',
  'The University of Manchester': 'University of Manchester',
  'Northeastern University, China': 'Northeastern University',
};

export const figureCaptions: Record<string, string> = {
  factorization: '分别估计语音帧的均值和方差，用状态空间对偶（SSD）和混合专家（MoE）刻画帧级不确定性。',
  ecsa: '在说话人匿名化中，静态分支利用数据集的情绪软标签，动态分支利用单条语音的残差信息，共同补偿情绪。',
  'target-confusion': '两条分支分别对目标人声和干扰人声建模。选错说话人时，由 TCR 纠正提取结果。',
  gaze: '作者演示截图。绿框标出视线选中的说话人，系统从混合语音中提取这个人的声音。',
  'u3-xi': '用多头注意力中的精度矩阵估计说话人表征的不确定性',
  memo: 'MeMo 如何利用说话人记忆和上下文记忆提取目标人声',
  'ts-sp': 'TS-SP 学习说话人表征及判断两段语音是否来自同一人的训练流程',
  'xi-plus': 'XI+ 的时序建模与不确定性监督',
  'ai-egg': 'AI-EGG 试验从招募、随机分组到随访和分析的流程',
  'back-end': '常规方法与考虑不确定性的自适应分数归一化在 Vox1-H 上的得分分布',
  robust: '五档分类难度下，语音表征与说话人类别中心的余弦相似度',
  tokens: '从滤波器组特征到离散音频单元的跨特征知识蒸馏',
  qamo: '单中心与 QAMO 多中心方法在伪造语音检测中的差异',
  emoeus: 'EmoEUS 中的多模态特征融合和不确定性监督',
  gradient: '原始语音与增强语音对应的 XLSR-Conformer-TCM 损失曲面',
  emoshift: 'EmoShift 语音合成模型中的 EmoSteer 层',
  i4u: 'Multi2dCoTNet 在说话人识别中的训练与推理路径',
  preference: '构建含错误样本的偏好对、适配评判模型与融合分数的流程',
  speakercard: 'SpeakerCard-1M 数据构建、质量控制与评估流程',
  avse: '真实场景视听语音增强挑战赛第二赛道的视频退化和远场条件',
  momuse: 'MoMuSE 的说话人提取与参考声纹更新模块',
  attention: '通过反向选择性听觉注意力提取目标人声并去除噪声',
  'multi-level': '结合频谱、帧级与语句级参考信息提取目标人声',
  'bav-mossformer2': 'BAV-MossFormer2 的双通道编码与自适应视听融合',
  gnn: '用图神经网络、消息传递和多层感知机探测语言模型表征',
  activeextract: 'ActiveExtract 如何结合视听说话人检测与目标人声提取',
  enrollment: '增强参考语音并提取目标说话人的处理流程',
  wesep: 'WeSep 中的目标线索编码器与语音提取网络',
  davse: '四种视听提取架构如何利用说话人身份与唇音同步信息',
  l3das: 'L3DAS23 挑战赛中的流注意力 U-Net 架构',
  vcse: 'VCSE 的视听提取和音频上下文提取模块',
  'dmc-aec': 'DMC-AEC 的回声估计、回声消除与降噪流程',
  bottleneck: '卷积网络的多层全连接结构在 MNIST 和 Fashion-MNIST 上的信息平面',
};

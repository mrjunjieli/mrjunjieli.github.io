import papers from '../data/papers.json';
import {translate, type Language} from './profile';

// Editorial order. Stable IDs also form the public URLs and image filenames.
export const selected = [
  'memo', 'u3-xi', 'wesep', 'multi-level', 'attention', 'activeextract', 'momuse', 'xi-plus', 'ts-sp'
] as const;
export type StudyId = (typeof selected)[number];
export const detailURL = (lang: Language, id: string) => (lang === 'en' ? '/' : '/zh/') + 'research/' + id + '/';
export const sectionURL = (lang: Language, id: string) => (lang === 'en' ? '/' : '/zh/') + '#study-' + id;
export const isSelected = (id: string): id is StudyId => selected.some(slug=>slug===id);

type Result = {
  metric: 'EER' | 'SI-SNR' | 'SI-SDR' | 'SI-SDRi';
  decimals: 2 | 3;
  variants: [string, string];
  comparisons: [label:string, baseline:number, result:number][];
  context: string;
  caveat: string;
  table: string;
  source: string;
};

type StudyText = {
  name: string;
  question: string;
  alt: string;
  summary: string;
  steps: [string,string][];
  benchmark: Result;
};

export function formatValue(n:number, result:Result) {
  return n.toFixed(result.decimals) + (result.metric === 'EER' ? '%' : ' dB');
}

export function studyList(lang: Language) {
  const t=translate(lang);
  const text: Record<StudyId, StudyText> = {
    'memo': {
      name: 'MeMo',
      question: t('What if the speaker slips out of view?', '镜头里看不到人了，还能听清他说话吗？'),
      alt: t('Two people talking in a Hong Kong café', '香港茶餐厅里正在交谈的两个人'),
      summary: t('When a speaker turns away, MeMo uses the voice it just extracted as a reference. That helps it follow the same person through a gap in the video.', '说话人转过身，口型线索就断了。MeMo 把刚刚提取的那段人声作为参考，在接下来的混音里继续跟踪同一个人。'),
      steps: [
        [t('Find the speaker','找到目标'),t('Start with a clear view of the speaker. Match the lip movements to the mixture to isolate the first stretch of speech.', '先用清晰的画面和混合语音，借助口型提取目标说话人的第一段声音。')],
        [t('Keep a reference','记住刚才的声音'),t('The system can store a voiceprint, the changing patterns of recently extracted speech, or both.', '记忆库可以储存声纹，也可以保留最近一段语音随时间变化的特征，两者可以同时使用。')],
        [t('Follow the next phrase','跟上下一句话'),t('Combine those memories with the available video. Update the reference as the listening window moves forward.', '把记忆和现在能看到的画面结合起来，每向前处理一小段语音，就更新一次参考。')],
      ],
      benchmark: {
        metric:'SI-SNR', decimals:2, variants:[t('Retrained baseline','重训基线'),'MeMo'],
        comparisons:[['TDSE',8.13,10.34],['USEV',7.40,9.47],['BSRNN',7.98,10.98]],
        context:t('VoxCeleb-2mix · 3,000 two-speaker mixtures. Online extraction with simulated video damage. Each backbone is compared with its own retrained baseline.', 'VoxCeleb-2mix 的 3,000 段双人混音。实验模拟画面受损，在线提取语音。每个骨干网络都与自己在受损数据上重训的基线比较。'),
        caveat:t('The first two seconds of video are clear. This comparison uses only the speech context bank and does not test a speaker who has never appeared on camera.', '实验从两秒清晰画面开始，表中只启用了语音上下文记忆库。目标人物从未入镜的情况需要另外验证。'),
        table:'XIII',source:'https://arxiv.org/pdf/2507.15294v3#page=12',
      }
    },
    'u3-xi': {
      name:'U³-xi',
      question:t('Which parts of a voice can we trust?', '认出一个人，哪几秒声音最可靠？'),
      alt:t('Two speech waveforms on a laboratory oscilloscope','实验室示波器上的两条声波'),
      summary:t('A clear syllable and a word buried in noise carry different clues. U³-xi estimates how reliable each moment is and gives stronger evidence more weight when comparing voices.', '清晰的音节和被噪声盖住的词，对识别身份的帮助不同。U³-xi 逐帧估计不确定性，让更可靠的声音在比对时发挥更大的作用。'),
      steps:[
        [t('Estimate reliability','估计每一帧的可靠性'),t('Look across short and long windows of speech to estimate uncertainty at each moment.', '用不同时间跨度的注意力窗口，结合前后语音估计每一帧的不确定性。')],
        [t('Build a voiceprint','形成声纹'),t('Downweight uncertain frames when pooling a recording. Uncertainty also adjusts the training objective for speaker classification.', '汇总整段录音时，降低不可靠片段的权重。训练说话人分类器时也引入不确定性。')],
        [t('Compare recordings','比较两段录音'),t('Score the pair using the reliability of both voiceprints. The comparison below enables uncertainty-aware scoring with ρ = 1.', '比较两条声纹时，同时考虑两段录音的可靠性。下方结果使用 ρ = 1，开启不确定性感知打分。')],
      ],
      benchmark:{
        metric:'EER',decimals:3,variants:['ASTP','U³-xi (ρ = 1)'],
        comparisons:[['Vox1-O',1.069,0.782],['Vox1-E',1.209,1.016],['Vox1-H',2.310,1.888]],
        context:t('Three VoxCeleb1 test lists. Both systems use ECAPA-TDNN512 trained on VoxCeleb2. ASTP has 6.19M parameters and U³-xi has 6.69M.', '在 VoxCeleb1 的三组测试列表上比较。两者都在 VoxCeleb2 上训练，骨干均为 ECAPA-TDNN512。ASTP 和 U³-xi 的参数量分别为 619 万和 669 万。'),
        caveat:t('The choice of metric matters. On CNCeleb, EER improved but minimum detection cost increased from 0.633 to 1.000, as reported in Table V.', '指标的选择会影响结论。表 V 中，换到 CNCeleb 后，等错误率下降了，最小检测代价却从 0.633 升到 1.000。'),
        table:'IV',source:'https://arxiv.org/pdf/2601.15719v3#page=9',
      }
    },
    'wesep': {
      name:'WeSep',
      question:t('Can a voice sample guide the search for one speaker?', '只听过一段样音，能单独提取这个声音吗？'),
      alt:t('Two audio channels on a mixer overlooking Victoria Harbour','维港边的调音台与两条音频通道'),
      summary:t('WeSep is an open-source toolkit for isolating a voice using a short reference recording. It lets researchers compare different ways of teaching a separator whom to listen to.', 'WeSep 是一套开源工具，用一段参考录音，从多人混音中提取指定的人声。研究者可以替换编码器和分离网络，在同样的录音上比较不同方案。'),
      steps:[
        [t('Mix the training audio','准备混音'),t('Mix individual recordings during training and pick a separate recording from the target speaker as a reference.', '训练时动态混合单人录音，再从目标说话人的其他录音里挑一段作为参考。')],
        [t('Specify a voice','指明要找的声音'),t('A speaker encoder turns the reference into a vector. The separator uses this vector to find that voice in the mixture.', '说话人编码器把参考声音转成向量，分离网络用这个向量在混音里寻找对应的人声。')],
        [t('Compare training choices','对照训练方式'),t('Keep the pretrained encoder fixed or train it jointly with the separator. WeSep makes these choices comparable in one setup.', '一种做法是固定预训练的编码器，另一种是让它和分离网络一起训练。WeSep 让这两种做法在同一套配置下可比。')],
      ],
      benchmark:{
        metric:'SI-SDR',decimals:2,variants:[t('Frozen encoder','固定编码器'),t('Joint training','联合训练')],
        comparisons:[['ResNet34',13.18,13.96],['ECAPA-TDNN',13.32,13.87]],
        context:t('Libri2Mix-Eval, trained on train-100. The BSRNN separator is held constant and both recipes omit the extra classification loss.', '在 Libri2Mix 的 train-100 上训练，在 Eval 上测试。分离网络固定为 BSRNN，两组都不使用额外的多任务分类损失。'),
        caveat:t('These two encoders benefited from joint training. The paper also describes a CAM++ encoder trained on more data that performed better when kept fixed.', '这两种编码器都从联合训练中获益。作者也报告了例外，在更大数据集上预训练的 CAM++ 保持固定时效果更好。'),
        table:'4',source:'https://www.isca-archive.org/interspeech_2024/wang24fa_interspeech.pdf#page=4',
      }
    },
    'multi-level': {
      name:'Multi-level',
      question:t('What else can a voice sample tell us?', '一段样音除了声纹，还能提供什么线索？'),
      alt:t('A speaker and three layers of a voice appearing in front of the microphone', '麦克风前，说话声呈现出三层波形'),
      summary:t('One voiceprint can lose the way a voice changes over time. This approach keeps fine spectral details and matches individual moments in the reference to the mixture.', '把整段录音压成一个声纹向量，可能会丢掉声音随时间变化的细节。保留频谱和逐帧线索，可以在混音里找到更接近参考声音的片段。'),
      steps:[
        [t('Align the reference','对齐参考录音'),t('Match each frame of the mixture with frames in the reference and use their similarity to build a time–frequency map.', '比较参考录音和混音的逐帧表示，根据相似度重组参考频谱，得到时频图。')],
        [t('Use the context','利用上下文'),t('Cross-attention picks out the parts of the reference that matter for each moment in the mixture.', '交叉注意力为混音的每一帧挑选最相关的参考语音特征。')],
        [t('Recover the voice','还原目标声音'),t('Feed the spectral map and the time-varying voice features to a BSRNN separator.', '用时频图和随时间变化的语音特征共同引导 BSRNN 分离网络，提取目标语音。')],
      ],
      benchmark:{
        metric:'SI-SDRi',decimals:2,variants:[t('One voiceprint','单个声纹'),t('Combined cues','组合线索')],
        comparisons:[[t('Map + context','时频图和上下文'),13.17,15.91],[t('All three cues','全部三类线索'),13.17,15.85]],
        context:t('Libri2Mix-100 training with a BSRNN separator. Both speakers were extracted from each of 3,000 clean 16 kHz test mixtures.', '使用 Libri2Mix-100 训练 BSRNN。在 3,000 段 16 kHz 的无额外噪声混音中，分别提取两位说话人。'),
        caveat:t('With the map and context together, 97.02% of extractions improved SI-SDR by more than 1 dB, up from 92.08%. Adding the single voiceprint gave no further gain.', '时频图和上下文组合后，SI-SDR 提高超过 1 dB 的提取比例从 92.08% 升到 97.02%。再加入整句声纹，效果没有继续提高。'),
        table:'I',source:'https://arxiv.org/pdf/2410.16059v2#page=4',
      }
    },
    'attention':{
      name:'SEANet',
      question:t('Can learning what to ignore help isolate a voice?', '想听清一个人，先学会忽略哪些声音？'),
      alt:t('A singer under a spotlight in a crowded club','舞台灯光下的歌手和台下听众'),
      summary:t('Lip movement points to the person we want to hear. SEANet also tracks competing voices and background sounds so it can suppress the interference.', '口型能帮我们找到想听的人。SEANet 还单独估计其他人的声音和环境干扰，用这些线索减少提取结果中残留的杂音。'),
      steps:[
        [t('Match the lips to the audio','对齐声音和口型'),t('Align the visible speaker’s mouth movements with the mixture to identify the voice of interest.', '用画面中的口型给混合语音提供参考，定位要提取的人声。')],
        [t('Separate the two roles','分两路估计'),t('One branch models the target voice and another keeps track of everything competing with it.', '一路跟踪目标语音，另一路估计其余声音和干扰。')],
        [t('Suppress interference','选择性抑制'),t('Self-attention links speech across time. Reverse attention reduces the influence of the sounds tracked in the interference branch.', '自注意力帮助保留语音的连贯性，反向注意力降低干扰分支所跟踪声音的影响。')],
      ],
      benchmark:{
        metric:'SI-SDR',decimals:2,variants:[t('Comparison','对照系统'),'SEANet'],
        comparisons:[[t('S4 · regular attention','S4 · 常规注意力'),12.75,13.08],[t('AV-DPRNN · speech only','AV-DPRNN · 仅语音支路'),10.24,13.08]],
        context:t('LRS2 under matched training conditions. Compare SEANet with S4 to isolate the change in attention direction, or with AV-DPRNN to see the full architectural change.', '在 LRS2 上保持训练条件一致。S4 对照单独检验注意力方向的作用，AV-DPRNN 对照展示整套结构变化带来的差异。'),
        caveat:t('Changing the attention direction accounts for 0.33 dB of improvement over S4. The 2.84 dB gap to AV-DPRNN includes other changes to the system.', '相对 S4，改变注意力方向带来了 0.33 dB 的提升。相对 AV-DPRNN 的 2.84 dB 差距包含其他结构变化。'),
        table:'V',source:'https://arxiv.org/pdf/2404.18501v3#page=10',
      }
    },
    'activeextract':{
      name:'ActiveExtract',
      question:t('How do you follow one voice as people take turns?', '两个人轮流说话，怎样只听到其中一位？'),
      alt:t('A radio host speaking while the guest listens','电台主持人说话时，来宾正在听'),
      summary:t('People pause, take turns and sometimes talk over each other. ActiveExtract uses the timing of sound and lip movements to find out when one person speaks.', '人在交谈时会停顿、接话，偶尔同时开口。ActiveExtract 把嘴唇的动作和声音对齐，让分离网络知道目标人物什么时候在说话。'),
      steps:[
        [t('Locate speech','找到发声时刻'),t('Use TalkNet to locate moments when the face in the video is speaking.', '让 TalkNet 从声音和人脸画面中找到目标人物开始和停止说话的时刻。')],
        [t('Keep the timing','保留每一帧的细节'),t('Combine features for lip motion with information about how closely the audio matches that motion.', '将口部动作特征和视听同步特征拼接，保留逐帧信息。')],
        [t('Reconstruct the waveform','重建波形'),t('Guide the separator with these features to estimate a mask, then decode the masked signal into the target voice.', '用这些线索引导分离网络生成掩码，保留与目标有关的成分，再解码成目标语音。')],
      ],
      benchmark:{
        metric:'SI-SNR',decimals:2,variants:['AV-Sepformer*','ActiveExtract'],
        comparisons:[[t('All active clips','目标有发声的片段'),6.17,10.67],[t('40–60% overlap','重叠率 40% 至 60%'),4.82,8.32]],
        context:t('IEMOCAP-2Mix, two-speaker mixtures without added noise or reverb. Both models use AV-Sepformer and the same loss. The asterisk marks the retrained baseline.', 'IEMOCAP-2Mix 的双人混音，没有额外噪声或混响。两者使用相同的 AV-Sepformer 骨干和损失函数。星号表示作者重训的基线。'),
        caveat:t('These averages cover clips in which the target speaks. For entirely silent targets, the baseline left less residual audio, a separate measure reported in the paper.', '这里统计的是目标人物有发声的片段。如果目标人物全程沉默，论文用残留声音的功率衡量效果，该项对照中基线的抑制更彻底。'),
        table:'2',source:'https://arxiv.org/pdf/2309.08408v1#page=4',
      }
    },
    'momuse':{
      name:'MoMuSE',
      question:t('What keeps a voice in focus when video drops out?', '视频突然掉帧，还能跟上刚才的声音吗？'),
      alt:t('A camcorder loses part of a face at an outdoor market','街市中的摄像机屏幕出现局部画面缺失'),
      summary:t('A video glitch can hide the lip movements that identify a speaker. MoMuSE keeps a voiceprint in memory and adjusts how much it trusts that memory as the picture changes.', '画面中断时，MoMuSE 可以借用先前可靠的声纹。每处理一小段语音，它都会判断眼前的线索有多可信，再决定要多依赖记忆。'),
      steps:[
        [t('Estimate a voiceprint','建立初始声纹'),t('Use the first short window of audio and video to form a reference for the target speaker.', '从最初一小段声音和画面中，估计目标说话人的声纹。')],
        [t('Balance old and new','平衡新旧线索'),t('Use visual cues to decide how to combine the new voiceprint estimate with the saved one.', '根据可用的画面，决定刚得到的声纹和记忆中的声纹各占多大权重。')],
        [t('Update selectively','选择何时更新'),t('Only replace the saved voiceprint when the average attention weight on the new estimate exceeds a threshold.', '只有当新声纹的平均注意力权重超过阈值，才替换记忆中保存的声纹。')],
      ],
      benchmark:{
        metric:'SI-SNR',decimals:2,variants:['MuSE','MoMuSE'],
        comparisons:[[t('Missing video','画面缺失'),3.46,6.13],[t('Covered lips','口部遮挡'),7.32,7.08],[t('Low resolution','低分辨率'),7.37,7.39]],
        context:t('Simulated two-speaker mixtures from VoxCeleb2, processed online. In this experiment, damaged frames can appear from the start.', '在 VoxCeleb2 的模拟双人混音中在线处理。实验允许画面从开头就出现损坏。'),
        caveat:t('Missing video shows the clearest improvement. The result drops slightly with covered lips and changes very little at low resolution.', '画面缺失时提升最明显。口部遮挡时结果略有下降，低分辨率条件下变化很小。'),
        table:'III',source:'https://arxiv.org/pdf/2412.08247v2#page=5',
      }
    },
    'xi-plus':{
      name:'XI+',
      question:t('How can a model learn when to trust a recording?', '一段录音有多可靠，模型怎么学会判断？'),
      alt:t('A handheld voice recorder near a Hong Kong tram in the rain','雨夜电车旁的手持录音机'),
      summary:t('Two recordings of a person rarely produce identical voiceprints. XI+ uses the distance from that person’s average voiceprint to teach a model to estimate uncertainty.', '同一个人在不同录音里的声纹也会变化。XI+ 用每次录音与这个人平均声纹的差异来训练模型，让它估计自己对这次录音有多少把握。'),
      steps:[
        [t('Listen in context','结合前后语音'),t('Use temporal attention to estimate the uncertainty of individual frames in their context.', '用时序注意力结合上下文，估计每一帧声音的不确定性。')],
        [t('Learn from variation','从差异中学习'),t('Calculate the average embedding of each speaker and train the uncertainty estimate against each recording’s deviation from it.', '算出同一个人多段录音的声纹中心，用单段声纹相对中心的偏差来监督模型的预测。')],
        [t('Adjust the score','调整比对分数'),t('Use a learned scaling factor to let estimated uncertainty influence the cosine score between two voiceprints.', '用学到的缩放因子，让预测的不确定性参与两条声纹的余弦打分。')],
      ],
      benchmark:{
        metric:'EER',decimals:3,variants:['xi-vector','XI+'],
        comparisons:[[t('Eval · fine-tuned','评测集 · 微调'),13.342,11.745],[t('Dev · fine-tuned','开发集 · 微调'),13.265,12.265],[t('Eval · no fine-tuning','评测集 · 未微调'),16.842,15.626],[t('Dev · no fine-tuning','开发集 · 未微调'),16.298,16.196]],
        context:t('NIST SRE 2024. Both systems use a Golden Gemini encoder and cosine scoring. Each pair uses the same setting for large-margin fine-tuning.', '使用 NIST SRE 2024。两套系统都用 Golden Gemini 编码器和余弦打分。每组对照中，大间隔微调的设置保持一致。'),
        caveat:t('The difference is smaller without large-margin fine-tuning. Model size also changes, from 9.49 million parameters to 10.24 million.', '没有大间隔微调时，两者的差距更小。两个模型的参数量也不同，分别为 949 万和 1,024 万。'),
        table:'2',source:'https://arxiv.org/pdf/2509.05993v4#page=4',
      }
    },
    'ts-sp':{
      name:'TS-SP',
      question:t('Does an audio language model know who spoke?', '语音大模型听懂了话，也能认出人吗？'),
      alt:t('A small robot listening to a microphone at dusk','傍晚戴着耳机的小机器人正在听麦克风里的声音'),
      summary:t('A model can understand the words and still miss the voice. TS-SP first teaches an audio encoder to retain identity cues, then trains the language model to compare two recordings.', '听懂一句话后，模型可能已经丢掉了说话人的身份线索。TS-SP 先训练音频编码器保留这些特征，再让语言模型判断两段录音是否来自同一个人。'),
      steps:[
        [t('Learn identities','先学会认人'),t('Train low-rank adapters on the audio side with speaker labels from VoxCeleb2. Supervise an intermediate layer of the audio encoder.', '用 VoxCeleb2 的说话人标签监督音频编码器的中间层，训练音频侧的低秩适配器。')],
        [t('Learn to compare','再学习比较'),t('Freeze the adapted audio encoder. Train adapters in the language model with pairs of recordings.', '冻结调整过的音频编码器，再用成对的录音训练语言模型侧的适配器。')],
        [t('Score each pair','为每对录音打分'),t('Take the difference between the log probabilities of the yes and no answers as a continuous score for speaker verification.', '比较模型回答“是”和“否”的对数概率，用二者之差为说话人验证打分。')],
      ],
      benchmark:{
        metric:'EER',decimals:2,variants:[t('Pair training','直接配对训练'),'TS-SP'],
        comparisons:[['Vox1-O',7.01,4.37],['Vox1-E',7.64,4.41],['Vox1-H',19.31,9.43],['CN-Celeb · 10%',16.49,16.74]],
        context:t('Both systems start from Qwen2.5-Omni-7B and use the same 200,000 pairs. The tests use cleaned VoxCeleb1 lists and a separate 10% sample of CN-Celeb trials.', '两个系统都以 Qwen2.5-Omni-7B 为基础，使用相同的 20 万组配对数据。在清理版 VoxCeleb1 测试列表和随机抽取的 10% CN-Celeb 测试对上评测。'),
        caveat:t('TS-SP includes an extra training stage. The lower errors on VoxCeleb did not carry over to the CN-Celeb sample, where EER rose from 16.49% to 16.74%.', 'TS-SP 多了一阶段训练。VoxCeleb 上的改善没有延续到跨域的 CN-Celeb 子集，等错误率从 16.49% 升到 16.74%。'),
        table:'1',source:'https://arxiv.org/pdf/2610.04887v1#page=3',
      }
    },
  };
  return selected.map((id,index)=>{
    const paper = papers.find(p=>p.id===id);
    if (!paper) throw new Error('Missing publication for ' + id);
    return {
      ...text[id], id, paper, index, image:'/studio/'+id+'.webp',
      href: detailURL(lang,id), back: sectionURL(lang,id),
      hue: ['orange','teal','violet'][index%3],
    };
  });
}
export type Study = ReturnType<typeof studyList>[number];

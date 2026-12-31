export const profile = {
  name: 'Junjie Li',
  chineseName: '李俊杰',
  portrait: '/studio/junjie-scholar.jpg',
  email: 'mrjunjieli@gmail.com',
  polyuEmail: 'junjie98.li@connect.polyu.hk',
  scholar: 'https://scholar.google.com.hk/citations?user=CInvjq8AAAAJ',
  github: 'https://github.com/mrjunjieli',
  linkedin: 'https://www.linkedin.com/in/junjie-li-4b0a17303/',
  rednote: 'https://www.xiaohongshu.com/user/profile/6539e3dc000000000400a8ec',
  polyu: 'https://www.polyu.edu.hk/',
};
export type Language = 'en' | 'zh';
export const translate = (lang: Language) => (en: string, zh: string) => lang === 'zh' ? zh : en;

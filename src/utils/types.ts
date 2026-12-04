import type { SchemaAchievement } from "./steamApi";

export type Heading = {
  depth: number;
  slug: string;
  text: string;
};

// 定义表示 Steam 游戏数据的接口
export type PlayedGame = {
  appid: string;
  playtime_2weeks: number;
  playtime_forever: number;
  img_icon_url: string;
  playtime_windows_forever: number;
  playtime_mac_forever: number;
  playtime_linux_forever: number;
  playtime_deck_forever: number;
};

export type Message = {
  index: string;
  btnName: string;
  content: string;
};

export class ToastMessageEvent extends Event {
  constructor(
    type: string,
    public index: string,
    public text: string,
    eventInitDict?: EventInit
  ) {
    super(type, eventInitDict);
  }
}


export interface CardAchievementData extends SchemaAchievement {
  isUnlock: boolean;
  unlocktime: number;
  description?: string;
  globalUnlockedPercent: number;
  icon: string;
  icongray: string;
}


export interface GameCardData {
  name: string;
  displayName: string;
  playtime_forever: number;
  imgurl: string;
  gameAchievement: CardAchievementData[];
}

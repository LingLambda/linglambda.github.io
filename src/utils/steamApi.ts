import get from "axios";
import { ENABLE_REQUEST } from "astro:env/server";
import type { PlayedGame } from "./types";

export interface SchemaStat {
  name: string;
  defaultvalue: number;
  displayName: string;
}

export interface GameSchema {
  gameName: string; // 内部代号，没有成就的不会给这个
  gameVersion: string;
  achievements: SchemaAchievement[];
  stats: SchemaStat[];
}

export interface PlayerAchievement {
  apiname: string;
  achieved: 0 | 1;
  unlocktime: number; // Unix 秒，未解锁为 0
  name?: string; // 传了 l 才有
  description?: string; // 传了 l 才有；隐藏成就为空字符串
}

export interface UserStatsForGame {
  steamID: string;
  gameName: string;
  achievements: { name: string; achieved: 1 }[]; // 只含已解锁
  stats: { name: string; value: number }[];
}

export interface GlobalAchievementPercent {
  name: string;
  percent: number;
}

const { STEAM_API_KEY, STEAM_ID } = import.meta.env;
if (ENABLE_REQUEST) {
  if (!STEAM_API_KEY) throw Error("STEAM_API_KEY not configured!");
  if (!STEAM_ID) throw Error("STEAM_ID not configured!");
}

const API_URL = "https://api.steampowered.com";
const API_HTTP_URL = "http://api.steampowered.com";
const WEB_URL = "https://store.steampowered.com";
const CDN_URL = "https://shared.fastly.steamstatic.com";
const CF_CDN_URL = "https://cdn.cloudflare.steamstatic.com";

//获取我玩过的游戏列表
export const playedGames = async (): Promise<PlayedGame[]> => {
  const path = "/IPlayerService/GetOwnedGames/v0001/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      key: STEAM_API_KEY,
      steamid: STEAM_ID,
      include_played_free_games: "true", // 包括免费游戏
      include_appinfo: "false", // 包括应用}
    },
  });
  const games = res.data.response.games;
  return await sortPlayedGame(games);
};

const sortPlayedGame = async (games: PlayedGame[]): Promise<PlayedGame[]> => {
  return games.sort(
    (game1, game2) => game2.playtime_forever - game1.playtime_forever,
  );
};

//获取指定应用详情
export const appdetails = async (
  appids: string | string[],
  filters?: string | string[],
  cc?: string,
) => {
  const path = "/api/appdetails";
  cc = cc ? cc : "CN";
  const res = await get(`${WEB_URL}${path}`, {
    params: {
      appids,
      filters,
      l: "schinese",
      cc,
    },
  });
  return await res.data;
};

//获取指定应用中文封面url
export const chineseImageUrl = (appid: string) =>
  `${CF_CDN_URL}/steam/apps/${appid}/header_schinese.jpg`;
//获取指定应用封面url
export const imageUrl = (appid: string) =>
  `${CF_CDN_URL}/steam/apps/${appid}/header.jpg`;

//获取指定应用中文封面
export const chineseImage = async (appid: string) => {
  const res = await get(chineseImageUrl(appid));
  return res.data;
};
export interface StoreItemName {
  appid: string;
  name: string;
}

//批量获取游戏的本地化名称（原始接口结构过于复杂，后面再考虑实现）
export const localizedGameNames = async (
  appids: string[],
  lang = "schinese",
  countryCode = "CN",
): Promise<Map<string, string>> => {
  const path = "/IStoreBrowseService/GetItems/v1/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      input_json: JSON.stringify({
        ids: appids.map((appid) => ({ appid })),
        context: { language: lang, country_code: countryCode },
        data_request: {}, // 空对象表示只要基础信息（包含 name）
      }),
    },
  });
  const items: StoreItemName[] = res.data.response?.store_items ?? [];
  return new Map(items.map((i) => [i.appid, i.name]));
};

// 成就相关接口

export interface SchemaAchievement {
  name: string; // API 名，用来和其他接口关联
  defaultvalue: number;
  displayName: string;
  hidden: 0 | 1;
  description?: string; // 隐藏成就没有这个字段
  icon: string;
  icongray: string;
}

//获取游戏的成就列表
export const gameSchema = async (
  appid: number,
  lang = "schinese",
): Promise<GameSchema> => {
  const path = "/ISteamUserStats/GetSchemaForGame/v2/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      key: STEAM_API_KEY,
      appid,
      l: lang,
    },
  });
  const game = res.data.game ?? {};
  const stats = game.availableGameStats ?? {};
  return {
    gameName: game.gameName ?? "",
    gameVersion: game.gameVersion ?? "",
    achievements: stats.achievements ?? [], // 没有成就的游戏没有这个字段
    stats: stats.stats ?? [],
  };
};

//获取我在某款游戏的成就完成情况
export const playerAchievements = async (
  appid: number,
  lang = "schinese",
): Promise<PlayerAchievement[]> => {
  const path = "/ISteamUserStats/GetPlayerAchievements/v1/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      key: STEAM_API_KEY,
      steamid: STEAM_ID,
      appid,
      l: lang, // 带上才返回 name/description
    },
  });
  const ps = res.data.playerstats;
  if (!ps?.success)
    throw new Error(ps?.error ?? "GetPlayerAchievements failed");
  return ps.achievements ?? [];
};

//获取我在某款游戏的统计数据（成就只含已解锁）
export const userStatsForGame = async (
  appid: number,
): Promise<UserStatsForGame> => {
  const path = "/ISteamUserStats/GetUserStatsForGame/v2/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      key: STEAM_API_KEY,
      steamid: STEAM_ID,
      appid,
    },
  });
  const ps = res.data.playerstats;
  return {
    steamID: ps.steamID,
    gameName: ps.gameName,
    achievements: ps.achievements ?? [],
    stats: ps.stats ?? [],
  };
};

//获取游戏各成就的全球解锁率
export const globalAchievementPercentages = async (
  appid: number,
): Promise<GlobalAchievementPercent[]> => {
  const path = "/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/";
  const res = await get(`${API_URL}${path}`, {
    params: {
      gameid: appid, // 注意参数名是 gameid，且不需要 key
    },
  });
  const list = res.data.achievementpercentages?.achievements ?? [];
  return list.map((a: { name: string; percent: string | number }) => ({
    name: a.name,
    percent: Number(a.percent), // 实测返回的是字符串，例如 "95.3"
  }));
};

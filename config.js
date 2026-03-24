module.exports = {
  clientId: 'yourSpotifyClientId',
  clientSecret: 'yourSpotifyClientSecret',
  proxy: 'http://127.0.0.1:2080',
  // 离线模式：true = 仅读本地缓存，不请求 Spotify API
  offlineMode: false,
  playlists: [
    { id: "5L19MYum0NTrg3ovhPhbK3", maxOffset: 6600 }, // 自动生成的内地
    { id: "5KLEKH61sfJHwuGUufWPGt", maxOffset: 1500 }, // 自动生成的港台
    { id: "5rpoVKWilsKzX2ADF6FHSv", maxOffset: 4800 }, // 自动生成的韩国
    { id: "4NVKpiT8JkQWZ4aLB0nG9H", maxOffset: 4500 }, // 自动生成的日本
    { id: "3gy0eybmZRUNBr6Pth7CrG", maxOffset: 8400 }, // 自动生成的欧美
  ],
};

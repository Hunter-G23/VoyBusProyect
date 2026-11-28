import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export const storage = {
  async get(key: string) {
    if (Platform.OS === "web")
      return globalThis.localStorage?.getItem(key) ?? null;
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string) {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string) {
    if (Platform.OS === "web") {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};
// Browser sessions use the server's HttpOnly cookie, never localStorage tokens.
let sessionRevision = 0;
let pendingWrite = Promise.resolve();
function writeSession(write: () => Promise<void>) {
  const result = pendingWrite.then(write);
  pendingWrite = result.catch(() => {});
  return result;
}
export const session = {
  revision: () => sessionRevision,
  get: () =>
    Platform.OS === "web"
      ? Promise.resolve(null)
      : pendingWrite.then(() => SecureStore.getItemAsync("voybus-token")),
  set: (token: string) => {
    sessionRevision++;
    return Platform.OS === "web"
      ? Promise.resolve()
      : writeSession(() => SecureStore.setItemAsync("voybus-token", token));
  },
  remove: () => {
    sessionRevision++;
    return Platform.OS === "web"
      ? Promise.resolve()
      : writeSession(() => SecureStore.deleteItemAsync("voybus-token"));
  },
};

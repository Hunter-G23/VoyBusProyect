import React from "react";
import { registerRootComponent } from "expo";
import App from "./App";
import { PreferencesProvider } from "./src/preferences";

function Root() {
  return React.createElement(PreferencesProvider, null, React.createElement(App));
}

registerRootComponent(Root);

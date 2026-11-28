import React from "react";
import { registerRootComponent } from "expo";
import App from "./App";
import { PreferencesProvider } from "./src/preferences";
import { ConfirmProvider } from "./src/confirm";

function Root() {
  return React.createElement(PreferencesProvider, null, React.createElement(ConfirmProvider, null, React.createElement(App)));
}

registerRootComponent(Root);

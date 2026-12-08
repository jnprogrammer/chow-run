// Public entry point for the menus block: a squad's remembered items and prices per restaurant.
// Server code (database); client components may import the pure helpers and types.
export { rankMenu, menuLabel, restaurantLabel, MENU_SUGGESTIONS, type MenuEntry } from "./rules.ts";
export { rememberMenuItem, squadMenu, topSquadItems } from "./service.ts";

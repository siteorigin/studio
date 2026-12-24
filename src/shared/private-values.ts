/** The private .env values a publish or push found in the website and stopped for: never a value. */
export interface PrivateValuesFound {
  /** Each variable in each file, for the author's choice to go ahead (project.allowPrivateValues). */
  ids: string[];
  /** Which variable is written where, a sentence each, naming every file `ids` allows. */
  lines: string[];
}

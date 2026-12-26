import {createLevel,reduce,derive} from './engine.js';
export {createLevel,reduce};
export function getView(state){const v=derive(state);return {...v,index:v.levelIndex,count:v.levelCount}}

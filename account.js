import {state} from './ui.js';
export async function connect(){}
export async function reload(){}
export async function accountPanel(){return '<p>Panel en preparación.</p>'}
export async function accountAction(){throw Error('La autenticación se conecta en la segunda parte.')}
export async function accountSubmit(){}

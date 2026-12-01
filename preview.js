import {limaDay} from './discovery.js';
const names=['Valentina Ríos','Amara Cruz','Nico Vidal','Lucía Vega','Alma Duarte','Mateo León'];
const cities=['Lima','Bogotá','Madrid','Lima','Montevideo','Quito'];
const types=['Editorial','Belleza','Pasarela','Street style','Editorial','Comercial'];
const previews=names.map((name,i)=>({id:'muestra-'+i,name,first_publication:new Date(Date.now()-i*8*86400000).toISOString(),slots:[{day:limaDay(i),period:'Tarde',urgent:i<2}],city:cities[i],specialty:types[i],plan:['Básico','Estándar','Premium'][i%3],bio:'Portafolio de muestra para explorar el directorio editorial.',extras:i<2?['Destacada']:[],cover:'/assets/model-'+i+'.jpg',gallery:[{id:'demo-foto-'+i,url:'/assets/model-'+i+'.jpg'}],stories:i%2===0?[{id:'demo-historia-'+i,url:'/assets/model-'+i+'.jpg',demo:true}]:[],demo:true}));
export {previews};

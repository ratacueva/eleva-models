const names=['Valentina Ríos','Amara Cruz','Nico Vidal','Lucía Vega','Alma Duarte','Mateo León'];
const cities=['Lima','Bogotá','Madrid','Lima','Montevideo','Quito'];
const types=['Editorial','Belleza','Pasarela','Street style','Editorial','Comercial'];
const previews=names.map((name,i)=>({id:'muestra-'+i,name,city:cities[i],specialty:types[i],bio:'Portafolio de muestra para explorar el directorio editorial.',extras:i<2?['Destacada']:[],cover:'/assets/model-'+i+'.jpg',gallery:[{url:'/assets/model-'+i+'.jpg'}],stories:[],demo:true}));
export {previews};

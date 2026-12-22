// Minimal PostgREST-shaped query builder over a disposable PGlite database.
// Supports only the filters the Studio dashboard uses, so tests exercise real SQL rows.
const IDENTIFIER=/^[a-z_][a-z0-9_]*$/;
const ident=name=>{if(!IDENTIFIER.test(name))throw Error('Unsupported identifier '+name);return `"${name}"`;};

export function postgrestQueryShim(db,{onQuery=()=>{}}={}) {
  return {from(table) {
    onQuery(table);
    const state={columns:'*',count:false,head:false,where:[],params:[],orders:[],range:null};
    const builder={
      select(columns='*',options={}) {
        state.columns=columns.split(',').map(column=>{
          column=column.trim();if(column==='*')return '*';
          const cast=/^([a-z_][a-z0-9_]*):([a-z_][a-z0-9_]*)::text$/.exec(column);
          return cast?`${ident(cast[2])}::text AS ${ident(cast[1])}`:ident(column);
        }).join(',');
        state.count=options.count==='exact';state.head=options.head===true;return builder;
      },
      eq(column,value) {state.params.push(value);state.where.push(`${ident(column)}::text=$${state.params.length}::text`);return builder;},
      is(column,value) {if(value!==null)throw Error('Only IS NULL is supported');state.where.push(`${ident(column)} IS NULL`);return builder;},
      in(column,values) {state.params.push(values.map(String));state.where.push(`${ident(column)}::text=ANY($${state.params.length}::text[])`);return builder;},
      gte(column,value) {state.params.push(value);state.where.push(`${ident(column)}>=$${state.params.length}`);return builder;},
      order(column,{ascending=true}={}) {state.orders.push(`${ident(column)} ${ascending?'ASC':'DESC'}`);return builder;},
      range(from,to) {state.range=[from,to];return builder;},
      async execute() {
        try {
          const where=state.where.length?' WHERE '+state.where.join(' AND '):'';
          if(state.head) {
            const result=await db.query(`SELECT count(*)::int AS count FROM ${ident(table)}${where}`,state.params);
            return {data:null,count:result.rows[0].count,error:null};
          }
          let sql=`SELECT ${state.columns} FROM ${ident(table)}${where}`;
          if(state.orders.length)sql+=` ORDER BY ${state.orders.join(',')}`;
          if(state.range)sql+=` LIMIT ${state.range[1]-state.range[0]+1} OFFSET ${state.range[0]}`;
          const result=await db.query(sql,state.params);
          const data=result.rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,typeof value==='bigint'?value.toString():value instanceof Date?value.toISOString():value])));
          return {data,count:state.count?data.length:null,error:null};
        } catch(error) {return {data:null,count:null,error:{code:error.code ?? 'XX000',message:error.message}};}
      },
      then(resolve,reject) {return builder.execute().then(resolve,reject);},
    };
    return builder;
  }};
}

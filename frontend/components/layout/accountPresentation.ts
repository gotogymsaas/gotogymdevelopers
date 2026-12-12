export function accountInitials(value?:string):string{
 const name=(value||'').trim().split('@')[0];const parts=name.split(/[\s._-]+/).filter(Boolean);
 return (parts.length>1?parts[0][0]+parts[1][0]:parts[0]?.slice(0,2)||'?').toUpperCase();
}

import React from 'react';
import {Link,useLocation} from 'react-router-dom';

const RETURN_ROUTES = new Set(['/dashboard','/smartwatch','/cards','/app-gotogym','/memory','/business-members','/business-wellbeing','/business-active-breaks','/business-billing','/coach-rrhh','/integrations','/applications','/consents']);
export function docsOrigin(pathname:string):{docsFrom:string}|undefined {
  return RETURN_ROUTES.has(pathname)?{docsFrom:pathname}:undefined;
}
export function docsReturn(state:unknown,signedIn:boolean):string {
  if(!signedIn)return '/';
  const from=state && typeof state==='object' && 'docsFrom' in state ? state.docsFrom : undefined;
  return typeof from==='string'&&RETURN_ROUTES.has(from)?from:'/dashboard';
}
export function DocsLink({children,hash=''}:{children:React.ReactNode;hash?:string}){
  const location=useLocation();
  return <Link to={{pathname:'/docs',hash}} state={docsOrigin(location.pathname)}>{children}</Link>;
}

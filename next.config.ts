import type {NextConfig} from 'next';
const config:NextConfig={
 poweredByHeader:false,
 serverExternalPackages:['pg','sharp','@aws-amplifygen3/db-js'],
 outputFileTracingIncludes:{'/api/**':['./public/fonts/*.ttf','./public/fonts/OFL.txt','./public/clamor-en-el-barrio-panama.png']},
 env:{
  NEXT_PUBLIC_AMPLIFY_BACKEND_URL:process.env.AMPLIFY_BACKEND_URL||'',
  NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY:process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY||'',
 },
 async headers(){return [{source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Frame-Options',value:'DENY'},{key:'Permissions-Policy',value:'camera=(self), microphone=(), geolocation=()'}]}];},
};
export default config;

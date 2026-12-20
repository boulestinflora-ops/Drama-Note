import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route("**/js/config.js",lambda r:r.fulfill(body='window.DN_CONFIG={supabaseUrl:"https://exemple-inexistant.supabase.co",supabaseAnonKey:"x"};',content_type="application/javascript"))
        await pg.route("https://exemple-inexistant.supabase.co/**",lambda r:r.abort())
        await pg.goto("http://localhost:8770/?invite=ABC1234");await pg.wait_for_timeout(1500)
        print("supabase chargé:",await pg.evaluate("!!window.supabase && !DN_API.demo"),"| accueil:",await pg.is_visible("#landing"),"| invitation notée:",await pg.evaluate("localStorage.getItem('dn-pending-code')"),"| url:",pg.url)
        await pg.fill("#email","a@b.fr");await pg.click("#loginForm button");await pg.wait_for_timeout(2500)
        print("message:",await pg.text_content("#loginMsg"));print("erreurs:",errs);await b.close()
asyncio.run(main())

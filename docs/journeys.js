export const SHOP = '931:22471';
export const EDITORIAL_CHAT = 'editorial-chat';
export const shopCategories = new Map([
  ['931:23759', 'Living'], ['931:27634', 'All'], ['931:27651', 'Bedroom'],
  ['931:27667', 'Stitching'], ['931:27683', 'Carry'],
]);

export const findNode = (node, id) => node.id === id ? node
  : node.children?.map(child => findNode(child, id)).find(Boolean);

export const products = {
  '931:29110': {name:'Rain or Shine · Character Umbrella', variant:'Black / Waterproof Fabric', price:168, asset:'assets/931-23788.png'},
  '931:23831': {name:'Rain or Shine · Character Umbrella', variant:'Bisque / Waterproof Fabric', price:168, asset:'assets/931-29115.png'},
  '931:27598': {name:'Little Companion · Dog Charm', variant:'Soft Fabric', price:128, asset:'assets/931-27606.png'},
  '931:27616': {name:'Branch Notes · Bird Charm', variant:'Soft Fabric', price:98, asset:'assets/931-27624.png'},
};
export const buyButtons = new Set(['931:29139','931:23866','931:27602','931:27620']);
export const orderScreens = new Set(['931:47104','931:25578','931:25603','931:25623','931:25652','931:28873']);
export const patternSteps = new Map([
  ['931:22697',0], ['931:22748',1], ['931:23193',2], ['931:23638',3],
]);

function walk(node, visit) {
  visit(node);
  for (const child of node.children || []) walk(child, visit);
}

export function withPurchase(screen, product) {
  const copy=structuredClone(screen);
  if (screen.id==='931:47104') {
    route(copy,'931:47125','no-standard-coupons');
    findNode(copy,'931:47127').characters='None eligible';
  }
  if (screen.id==='931:25652') {
    route(copy,'931:25655','931:47104');
    findNode(copy,'I931:25655;437:298').characters='Review Order';
    findNode(copy,'931:25663').characters='Your item will be prepared for shipping after payment.';
    findNode(copy,'931:25682').characters=product.variant+' / 1 item';
  }
  walk(copy, node=>{
    const text=node.characters;
    if (node.name==='复用现有商品图' && node.asset) node.asset=product.asset;
    if (!text) return;
    node.characters=text.replaceAll('Rain or Shine · Custom Umbrella',product.name)
      .replaceAll('Doubao Portrait / Waterproof Fabric',product.variant)
      .replaceAll('Design & Placement Saved','Ready to ship')
      .replace(/(¥\s*)168\b/g,(_,currency)=>currency+product.price)
      .replace('Check your pattern, placement and shipping details before ordering.','Check your item and shipping details before ordering.')
      .replace("we'll confirm your design and production next.","we’ll prepare your item for shipping.")
      .replace('Confirm your design → Embroidery production → Shipping','Order confirmed → Packing → Shipping')
      .replace('After payment, track production in My Orders.','After payment, track delivery in My Orders.')
      .replace('In Production · Your one of a kind is taking shape','Preparing your order')
      .replace('Your design and payment are confirmed. We are arranging production.','Payment confirmed. We are preparing your item for shipping.')
      .replace('✓ Design and options confirmed','✓ Item and address confirmed')
      .replace('In production → Shipping next','Packing → Shipping next')
      .replace('Production Progress','Shipping Progress')
      .replace('Production Status','Shipping Status');
  });
  return copy;
}

function route(screen, id, destinationId, type = 'NODE') {
  const node = findNode(screen, id);
  if (node) node.reactions = [{
    trigger: {type: 'ON_CLICK'},
    actions: [{type, destinationId, navigation: 'NAVIGATE'}],
  }];
}

export function buildShop(shop, catalog) {
  const body = findNode(shop, '931:22473');
  const products = findNode(catalog, '931:23761');
  body.children = [...body.children.slice(0, 4), ...products.children];
  const umbrellaImage=findNode(shop,'931:23788');
  umbrellaImage.rotation=0;
  umbrellaImage.x=0;
  delete body.layout;
  const catalogStart = 647;
  for (const node of products.children) node.y += catalogStart;
  route(shop, '931:23770', '931:23759');
  route(shop, '931:23800', 'coming-soon');
  body.height = catalogStart + products.height;
  return shop;
}

export function buildEditorialChat(chat, inbox) {
  chat.id = EDITORIAL_CHAT;
  chat.name = 'Messages · XIUJI Editorial';
  const avatar = findNode(inbox, 'I931:25419;582:8821');
  const profile = findNode(chat, '931:25430');
  profile.children = profile.children.map(node => node.id === '931:25432'
    ? {...avatar, x: node.x, y: node.y, width: 56, height: 56} : node);
  findNode(chat, '931:25433').characters = 'XIUJI Editorial';
  findNode(chat, '931:25433').width = 240;
  findNode(chat, '931:25434').characters = 'Handmade Everyday';
  const message = findNode(chat, 'I931:25439;587:10054');
  message.characters = 'A note from Chaoshan,\nwritten in golden thread.';
  message.width = 182;
  const content = findNode(chat, '931:25429');
  content.children = content.children.filter(node => !['931:25440','931:25441'].includes(node.id));
  findNode(chat, '931:25444').y = 271;
  findNode(chat, '931:25442').y = 435;
  findNode(chat, '931:25450').y = 435;
  return chat;
}

export function normalizeScreen(screen) {
  if (screen.id === '931:22649') {
    const frame=findNode(screen,'931:22659');
    const art=findNode(screen,'931:22660');
    Object.assign(art,{x:0,y:0,width:frame.width,height:frame.height,fit:'contain'});
  }
  const routes = {
    '931:22415': {'931:22425':'931:27651','931:22430':'931:24602'},
    '931:22562': {
      '931:22580':'931:28586','931:22584':'931:27699','931:22585':'931:27699',
      '931:22593':'coming-soon','931:22595':'coming-soon',
      '931:22600':'931:25461','931:22601':'931:25461','931:22604':'931:25461',
      '931:22609':'coming-soon','931:22612':'coming-soon',
    },
    '931:25391': {'931:25419':EDITORIAL_CHAT,'931:25404':'coming-soon','931:25410':'931:28986'},
    '931:25461': {'931:25512':EDITORIAL_CHAT},
    '931:28560': {'931:28573':'931:25461'},
    '931:28586': {'931:28596':'931:25461'},
    '931:24480': {'931:24519':'coming-soon'},
  };
  for (const [id, destination] of Object.entries(routes[screen.id] || {})) route(screen, id, destination);
  if (products[screen.id]) {
    walk(screen,node=>{
      if (buyButtons.has(node.id)) route(screen,node.id,'931:47104');
      if (node.type==='TEXT'&&node.characters==='Customize This') node.characters='Buy Now';
      if (node.name.startsWith('列表/已选')) delete node.reactions;
    });
  }
  if (screen.id==='931:29110') {
    findNode(screen,'931:29115').asset=products[screen.id].asset;
    findNode(screen,'931:29127').characters=products[screen.id].variant+' / 1 item';
  }
  if (screen.id==='931:22748') {
    route(screen,'931:23186','931:23193');
    findNode(screen,'I931:23186;437:296').characters='Continue to Edit';
  }
  const phase=patternSteps.get(screen.id)??(/^Placement ·/.test(screen.name)?3:undefined);
  if (phase!==undefined) {
    const stepIds={'931:22697':'931:22699','931:22748':'931:22751','931:23638':'931:23641'};
    let step=findNode(screen,stepIds[screen.id]);
    if(!step)walk(screen,node=>{if(node.name==='创作步骤')step=node;});
    if (!step) {
      const body=findNode(screen,'931:23195');
      step={id:'diy-stepper',name:'创作步骤',type:'FRAME',width:370,height:36,x:16,y:16};
      body.children.unshift(step);
      body.height+=56;
    }
    step.children=[];
    step.diyStep=phase;
  }
  if (screen.id === '931:22562') {
    const viewport = findNode(screen, '931:22566');
    viewport.y = 106;
    viewport.height = 648;
    screen.children[0] = viewport;
    const clearPhotos = {
      '931:22594':'5e379f7131df09eb958d7c9d4ae6fc71c10d11f7.png',
      '931:22610':'4f3858abecd107d043054b73c83044bf79dbb7ad.jpg',
    };
    for(const [id,file] of Object.entries(clearPhotos)){
      findNode(screen,id).asset='assets/original/'+file;
    }
  }
  if (screen.id === '931:25461') {
    findNode(screen, '931:25464').height = 672;
    route(screen, 'I931:25463;573:9717', undefined, 'BACK');
  }
  if (screen.id === '931:25391') route(screen, 'I931:25393;573:9717', undefined, 'BACK');
  if (screen.id === '931:25425' || screen.id === EDITORIAL_CHAT) {
    route(screen, 'I931:25427;573:9717', undefined, 'BACK');
    const bubble = findNode(screen, '931:25439');
    const artwork = findNode(bubble, 'I931:25439;587:10051');
    // The exported SVGs already face left. Place both layers inside the cloud frame.
    artwork.children = artwork.children.map(layer => {
      const graphic = layer.children[0];
      return {...graphic, x: artwork.width - graphic.x, rotation: 0, opacity: layer.opacity};
    });
  }
  return screen;
}

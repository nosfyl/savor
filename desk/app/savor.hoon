::  savor: a recipe box. owner-only, under /apps/savor:
::
::    GET    /api/state        everything
::    GET    /api/rev          {rev, timers}: has anything changed?
::    POST   /api/rec          {kind, b}: a new record, answers {id}
::    POST   /api/rec/<id>     {kind, b}: replace that record
::    DELETE /api/rec/<id>
::    POST   /api/settings     any json object up to 32 kB
::    POST   /api/photo        a jpeg as the body, answers {id}
::    GET    /photo/<id>       DELETE /api/photo/<id>
::    POST   /api/timer/<id>   {at, text, b}: at in unix ms, or null if paused
::    DELETE /api/timer/<id>
::    POST   /api/fetch        {url}: a page or picture, fetched by the ship
::    POST   /api/send         {ship, b}: a recipe for that ship's %savor
::    DELETE /api/gift/<id>    one that was sent to us
::    POST   /api/link/<id>    {slug}: make a recipe public at /savor/<slug>
::    DELETE /api/link/<id>    and private again
::    GET    /api/search?q=    for %vantage's launcher
::
::  and for anyone at all, only the recipes made public:
::
::    GET    /savor  /savor/<slug>   the same page, for looking
::    GET    /savor/json             {ship, title, recs: [{id, slug, at, b}]}
::    GET    /savor/<slug>/json  /savor/<slug>/photo
::
::    what's in a record (b) is the page's business; the agent checks its
::    kind and size, and that it's a json object.  timers live here so they
::    still ring when no page is open, and show on every device
::
/+  default-agent, dbug, server
|%
+$  kind   ?(%recipe %cook %plan %shop %pantry)
+$  rec    [=kind at=@da body=@t]
+$  timer  [at=(unit @da) text=@t body=@t]
+$  gift   [from=ship at=@da body=@t]
+$  versioned-state  $%(state-0)
+$  state-0
  $:  %0
      next=@ud
      rev=@ud
      recs=(map @ud rec)
      photos=(map @ud octs)
      settings=@t
      timers=(map @ta timer)
      gifts=(map @ud gift)
      links=(map @ta @ud)
  ==
::  mirrors of %hark's new-yarn action (sur/hark.hoon on %landscape)
+$  hark-flag     (pair ship term)
+$  hark-rope     [gop=(unit hark-flag) can=(unit (pair term hark-flag)) des=desk ted=path]
+$  hark-content  $@(@t $%([%ship p=ship] [%emph p=cord]))
+$  hark-action-1
  $:  %new-yarn
      all=?
      desk=?
      rop=hark-rope
      con=(list hark-content)
      wer=path
      but=(unit [title=cord handler=path])
  ==
+$  card  card:agent:gall
++  max-photo   600.000
++  max-photos  200.000.000
++  max-page    8.000.000
++  max-gifts   100  ::  waiting to be looked at, from everyone
++  max-each    10   ::  and from any one ship
--
::
%-  agent:dbug
=|  state-0
=*  state  -
^-  agent:gall
=<
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent this %|) bowl)
    hc    ~(. +> bowl)
++  on-init
  ^-  (quip card _this)
  :_  this(next 1, settings '{}')
  binds:hc
++  on-save  !>(state)
++  on-load
  |=  =vase
  ^-  (quip card _this)
  [binds:hc this(state !<(versioned-state vase))]
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?+    mark  (on-poke:def mark vase)
      %handle-http-request
    =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
    ::  a visitor who isn't logged in comes as a guest ship, not as us
    ::
    ?>  |(!authenticated.req =(src our):bowl)
    =^  cards  state  (handle:hc eyre-id req)
    [cards this]
  ::  a recipe from another ship
  ::
      %json
    =^  cards  state  (receive:hc !<(json vase))
    [cards this]
  ==
++  on-watch
  |=  =path
  ^-  (quip card _this)
  ?:  ?=([%http-response @ ~] path)  `this
  (on-watch:def path)
++  on-arvo
  |=  [=wire =sign-arvo]
  ^-  (quip card _this)
  ?+    wire  (on-arvo:def wire sign-arvo)
      [%eyre %connect *]  `this
  ::
      [%timer @ @ ~]
    ?.  ?=([%behn %wake *] sign-arvo)  `this
    =/  t  (~(get by timers) i.t.wire)
    ?~  t  `this
    ::  stopped, paused or moved since
    ::
    ?.  =(at.u.t (slaw %da i.t.t.wire))  `this
    [(tell:hc text.u.t '/') this(rev +(rev))]
  ::
      [%fetch @ @ @ ~]
    ?.  ?=([%iris %http-response *] sign-arvo)  `this
    :_  this
    (fetched:hc i.t.wire (slav %ud i.t.t.wire) (slav %t i.t.t.t.wire) client-response.sign-arvo)
  ==
++  on-peek   on-peek:def
++  on-agent
  |=  [=wire =sign:agent:gall]
  ^-  (quip card _this)
  ?:  ?=([?(%hark %send) *] wire)  `this
  (on-agent:def wire sign)
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
::
|_  =bowl:gall
++  handle
  |=  [eyre-id=@ta req=inbound-request:eyre]
  ^-  (quip card state-0)
  =/  give  (cury give-simple-payload:app:server eyre-id)
  =/  code  |=(n=@ud `(list card)`(give [[n ~] ~]))
  =/  made
    |=  n=@ud
    `(list card)`(give (json-response:gen:server (frond:enjs:format %id (numb:enjs:format n))))
  =/  line  (parse-request-line:server url.request.req)
  =/  site=(list @t)  ?.(?=([%apps %savor *] site.line) ~ t.t.site.line)
  =*  method  method.request.req
  =/  get   ?=(?(%'GET' %'HEAD') method)
  =/  post  ?=(%'POST' method)
  =/  del   ?=(%'DELETE' method)
  ::  what a public recipe needs, and nothing of ours
  ::
  =/  open=(unit simple-payload:http)  ?.(get ~ (public req site.line))
  ?^  open  [(give u.open) state]
  ?.  authenticated.req
    ?:  ?=([%api *] site)  [(code 403) state]
    [(give (login-redirect:gen:server request.req)) state]
  ?:  &(!get (foreign header-list.request.req))  [(code 403) state]
  =*  body  body.request.req
  ?.  ?=([%apps *] site.line)  [(code 405) state]
  ?.  ?=([%api *] site)
    ?.  get  [(code 405) state]
    :_  state
    ?+  site  (code 404)
      ~                                 (give (ok 'text/html' (file /web/index/html)))
      [%$ ~]                            (give (ok 'text/html' (file /web/index/html)))
      [%starters ~]                     (give (ok 'text/javascript' (file /web/starters/js)))
      [%manifest ~]                     (give (ok 'application/manifest+json' (as-octs:mimes:html (en:json:html manifest))))
      [%widgets ?(%timers %tonight %list) ~]  (give (ok 'text/html' (file /web/widgets/[i.t.site]/html)))
      [%photo @ ~]                      (give (photo (rush i.t.site dem)))
    ==
  =/  was  state
  =;  [cards=(list card) new=state-0]
    ?:  =(new was)  [cards new]
    [cards new(rev +(rev.was))]
  ?+    t.site  [(code 404) state]
      [%state ~]
    :_  state
    %-  give
    :_  `(as-octs:mimes:html state-cord)
    [200 ~[['content-type' 'application/json'] ['cache-control' 'no-store']]]
  ::
      [%rev ~]
    :_  state
    %-  give
    :_  `(as-octs:mimes:html (rap 3 '{"rev":' (nu rev) ',"timers":' timers-cord '}' ~))
    [200 ~[['content-type' 'application/json'] ['cache-control' 'no-store']]]
  ::
      [%rec ~]
    ?.  post  [(code 405) state]
    =/  r  (parse-rec body)
    ?~  r  [(code 400) state]
    [(made next) state(next +(next), recs (~(put by recs) next u.r))]
  ::
      [%rec @ ~]
    =/  id  (rush i.t.t.site dem)
    ?~  id  [(code 400) state]
    =/  old  (~(get by recs) u.id)
    ?~  old  [(code 404) state]
    ?:  del
      :-  (code 204)
      %=  state
        recs   (~(del by recs) u.id)
        links  (~(gas by *(map @ta @ud)) (skip ~(tap by links) |=([@ta n=@ud] =(n u.id))))
      ==
    ?.  post  [(code 405) state]
    =/  r  (parse-rec body)
    ?~  r  [(code 400) state]
    ?.  =(kind.u.r kind.u.old)  [(code 400) state]
    [(made u.id) state(recs (~(put by recs) u.id u.r(at at.u.old)))]
  ::
      [%settings ~]
    ?.  post  [(code 405) state]
    =/  s  (object body 32.768)
    ?~  s  [(code 400) state]
    [(code 204) state(settings (en:json:html u.s))]
  ::
      [%photo ~]
    ?.  post  [(code 405) state]
    ?~  body  [(code 400) state]
    ?:  (gth p.u.body max-photo)  [(code 413) state]
    ::  a jpeg starts ff d8 ff
    ::
    ?.  =(0xff.d8ff (end [3 3] q.u.body))  [(code 415) state]
    ?:  (gth (add p.u.body used) max-photos)  [(code 507) state]
    [(made next) state(next +(next), photos (~(put by photos) next u.body))]
  ::
      [%photo @ ~]
    ?.  del  [(code 405) state]
    =/  id  (rush i.t.t.site dem)
    ?~  id  [(code 400) state]
    [(code 204) state(photos (~(del by photos) u.id))]
  ::
      [%timer @ ~]
    =/  id=@ta  i.t.t.site
    ?.  &(((sane %ta) id) (lte (met 3 id) 32))  [(code 400) state]
    ?:  del  [(code 204) state(timers (~(del by timers) id))]
    ?.  post  [(code 405) state]
    =/  j  (object body 4.096)
    ?~  j  [(code 400) state]
    =/  at    (field u.j 'at')
    =/  text  (field u.j 'text')
    =/  b     (field u.j 'b')
    ?.  &(?=(?(~ [%n *]) at) ?=([%s *] text) ?=([%o *] b))  [(code 400) state]
    =/  ms=(unit @ud)  ?~(at ~ (rush p.at dem))
    ?:  &(?=(^ at) ?=(~ ms))  [(code 400) state]
    =/  when=(unit @da)  (bind ms from-unix-ms:chrono:userlib)
    ::  ones that rang long ago and were never dismissed go now
    ::
    =.  timers
      %-  ~(gas by *(map @ta timer))
      %+  skip  ~(tap by timers)
      |=([@ta t=timer] ?~(at.t | (lth (add u.at.t ~d1) now.bowl)))
    ?:  &((gte ~(wyt by timers) 50) !(~(has by timers) id))  [(code 409) state]
    :_  state(timers (~(put by timers) id [when p.text (en:json:html b)]))
    ?.  &(?=(^ when) (gth u.when now.bowl))  (code 204)
    [[%pass /timer/[id]/(scot %da u.when) %arvo %b %wait u.when] (code 204)]
  ::
      [%search ~]
    :_  state
    (give (json-response:gen:server (search (fall (~(get by (~(gas by *(map @t @t)) args.line)) 'q') ''))))
  ::
      [%fetch ~]
    ?.  post  [(code 405) state]
    =/  j  (object body 8.192)
    ?~  j  [(code 400) state]
    =/  url  (field u.j 'url')
    ?.  &(?=([%s *] url) (web p.url))  [(code 400) state]
    [[(fetch eyre-id 0 p.url) ~] state]
  ::
      [%send ~]
    ?.  post  [(code 405) state]
    =/  j  (object body 65.536)
    ?~  j  [(code 400) state]
    =/  who  (field u.j 'ship')
    =/  b    (field u.j 'b')
    ?.  &(?=([%s *] who) ?=([%o *] b))  [(code 400) state]
    =/  to  (slaw %p p.who)
    ?~  to  [(code 400) state]
    :_  state
    [[%pass /send %agent [u.to %savor] %poke %json !>(`json`b)] (code 204)]
  ::
      [%gift @ ~]
    ?.  del  [(code 405) state]
    =/  id  (rush i.t.t.site dem)
    ?~  id  [(code 400) state]
    [(code 204) state(gifts (~(del by gifts) u.id))]
  ::
      [%link @ ~]
    =/  id  (rush i.t.t.site dem)
    ?~  id  [(code 400) state]
    =/  old  (skim ~(tap by links) |=([@ta n=@ud] =(n u.id)))
    ?:  del
      [(code 204) state(links (~(gas by *(map @ta @ud)) (skip ~(tap by links) |=([@ta n=@ud] =(n u.id)))))]
    ?.  post  [(code 405) state]
    =/  r  (~(get by recs) u.id)
    ?.  &(?=(^ r) ?=(%recipe kind.u.r))  [(code 404) state]
    ?^  old  [(give (json-response:gen:server (frond:enjs:format %slug s+-.i.old))) state]
    =/  j  (object body 1.024)
    =/  slug  ?~(j ~ (field u.j 'slug'))
    ?.  ?=([%s *] slug)  [(code 400) state]
    =/  ok
      %+  levy  (trip p.slug)
      |=(c=@ |(=('-' c) &((gte c 'a') (lte c 'z')) &((gte c '0') (lte c '9'))))
    ?.  &(ok (gth (met 3 p.slug) 0) (lte (met 3 p.slug) 80) !=('json' p.slug))  [(code 400) state]
    ?:  (~(has by links) p.slug)  [(code 409) state]
    :_  state(links (~(put by links) p.slug u.id))
    (give (json-response:gen:server (frond:enjs:format %slug slug)))
  ==
::
++  binds
  ^-  (list card)
  :~  [%pass /eyre/connect %arvo %e %connect [~ /apps/savor] dap.bowl]
      [%pass /eyre/connect/public %arvo %e %connect [~ /savor] dap.bowl]
  ==
::  +public: pages and pictures anyone may have
::
++  public
  |=  [req=inbound-request:eyre all=(list @t)]
  ^-  (unit simple-payload:http)
  ?:  ?=([%apps %savor *] all)
    ?+    t.t.all  ~
        [%style ~]     `(ok 'text/css' (file /web/style/css))
        [%app ~]       `(ok 'text/javascript' (file /web/app/js))
        [%food ~]      `(ok 'text/javascript' (file /web/food/js))
        [%icon ~]      `(pic /web/icon-192/png)
        [%icon-512 ~]  `(pic /web/icon-512/png)
        [%fonts ?(%jetbrains %sharetech) ~]
      :-  ~
      :-  [200 ~[['content-type' 'font/woff2'] ['cache-control' 'max-age=604800']]]
      `.^(octs %cx (weld base /web/fonts/[i.t.t.t.all]/woff2))
    ==
  ?.  ?=([%savor *] all)  ~
  =/  site  t.all
  ?:  ?=(?(~ [%$ ~]) site)  `(public-page req ~)
  ?:  ?=([%json ~] site)
    =/  rows=(list @t)
      %+  murn  ~(tap by links)
      |=  [slug=@ta id=@ud]
      ^-  (unit @t)
      =/  r  (~(get by recs) id)
      ?~  r  ~
      `(rap 3 '{"id":' (nu id) ',"kind":"recipe","slug":"' slug '","at":' (ms at.u.r) ',"b":' body.u.r '}' ~)
    :-  ~
    %+  ok  'application/json'
    %-  as-octs:mimes:html
    %+  rap  3
    :~  '{"ship":"'  (scot %p our.bowl)  '","title":'  (en:json:html s+(told 'pubTitle'))
        ',"recs":['  (rap 3 (join ',' rows))  ']}'
    ==
  =/  id  (~(get by links) i.site)
  =/  r   ?~(id ~ (~(get by recs) u.id))
  ?~  r  `[[404 ['content-type' 'text/html']~] `(as-octs:mimes:html '<meta http-equiv="refresh" content="0;url=/savor">')]
  ?+  t.site  `[[404 ~] ~]
    ~          `(public-page req `[i.site body.u.r])
    [%json ~]  `(ok 'application/json' (as-octs:mimes:html body.u.r))
    [%photo ~]
      =/  p  (shot body.u.r)
      ?~  p  `[[404 ~] ~]
      `(photo p)
  ==
::  +told: a line of text from the settings, or ''
::
++  told
  |=  k=@t
  ^-  @t
  =/  j  (de:json:html settings)
  =/  v  ?~(j ~ (field u.j k))
  ?:(?=([%s *] v) p.v '')
::  +shot: which photo a recipe has
::
++  shot
  |=  body=@t
  ^-  (unit @ud)
  =/  j  (de:json:html body)
  =/  p  ?~(j ~ (field u.j 'photo'))
  ?.  ?=([%n *] p)  ~
  (rush p.p dem)
::  +public-page: the page, with a head for sites that preview links
::
++  public-page
  |=  [req=inbound-request:eyre one=(unit [slug=@ta body=@t])]
  ^-  simple-payload:http
  =/  src=tape  (trip .^(@t %cx (weld base /web/index/html)))
  =/  esc
    |=  t=@t
    ^-  tape
    %-  zing
    %+  turn  (trip (end [3 300] t))
    |=  c=@tD
    ^-  tape
    ?:(=('&' c) "&amp;" ?:(=('<' c) "&lt;" ?:(=('>' c) "&gt;" ?:(=('"' c) "&quot;" ~[c]))))
  =/  tag  |=([k=tape v=tape] ^-(tape "<meta property=\"{k}\" content=\"{v}\">\0a"))
  =/  j=json  ?~(one ~ (fall (de:json:html body.u.one) ~))
  =/  said  |=(k=@t =/(v (field j k) ?:(?=([%s *] v) (esc p.v) "")))
  =/  mine=tape  =/(t (esc (told 'pubTitle')) ?^(t t "{(scow %p our.bowl)}'s recipes"))
  =/  name=tape  ?~(one mine =/(n (said 'name') ?~(n mine n)))
  =/  desc=tape  ?~(one "" (said 'ings'))
  =/  at=tape
    =/  saved  (esc (told 'pubAt'))
    ?^  saved  saved
    =/  host  (get-header:http 'host' header-list.request.req)
    ?~(host "" (weld ?:(secure.req "https://" "http://") (esc u.host)))
  =/  head=tape
    ;:  weld
      "<title>{name}</title>\0a"
      (tag "og:title" name)
      (tag "og:site_name" mine)
      ?~(desc "" (tag "og:description" desc))
      ?~  one  (tag "og:image" "{at}/apps/savor/icon-512")
      ?~  (shot body.u.one)  (tag "og:image" "{at}/apps/savor/icon-512")
      %+  weld  (tag "og:image" "{at}/savor/{(trip slug.u.one)}/photo")
      "<meta name=\"twitter:card\" content=\"summary_large_image\">\0a"
    ==
  =/  old  "<title>Savor</title>"
  =/  i    (need (find old src))
  :_  `(as-octt:mimes:html :(weld (scag i src) head (slag (add i (lent old)) src)))
  :-  200
  :~  ['content-type' 'text/html; charset=utf-8']
      ['cache-control' 'no-cache']
      ['content-security-policy' 'frame-ancestors \'self\'']
  ==
::
++  search
  |=  q=@t
  ^-  json
  =/  low  |=(t=@t (cass (trip t)))
  =/  want  (low q)
  :-  %a
  %+  scag  8
  ^-  (list json)
  %+  murn  ~(tap by recs)
  |=  [id=@ud r=rec]
  ^-  (unit json)
  ?.  ?=(%recipe kind.r)  ~
  =/  j  (de:json:html body.r)
  =/  n  ?~(j ~ (field u.j 'name'))
  ?.  ?=([%s *] n)  ~
  ?~  (find want (low p.n))  ~
  `(pairs:enjs:format ~[title+n sub+s+'recipe' url+s+(rap 3 '/apps/savor#/r/' (nu id) ~)])
++  photo
  |=  id=(unit @ud)
  ^-  simple-payload:http
  =/  pic  ?~(id ~ (~(get by photos) u.id))
  ?~  pic  [[404 ~] ~]
  :_  pic
  :-  200
  :~  ['content-type' 'image/jpeg']
      ['x-content-type-options' 'nosniff']
      ['cache-control' 'private, max-age=31536000, immutable']
  ==
++  base  `path`/(scot %p our.bowl)/[q.byk.bowl]/(scot %da now.bowl)
++  ok
  |=  [type=@t =octs]
  ^-  simple-payload:http
  [[200 ~[['content-type' type] ['cache-control' 'no-cache']]] `octs]
++  file
  |=  =path
  ^-  octs
  (as-octs:mimes:html .^(@t %cx (weld base path)))
++  pic
  |=  =path
  ^-  simple-payload:http
  [[200 ~[['content-type' 'image/png'] ['cache-control' 'max-age=86400']]] `(file path)]
++  used
  ^-  @ud
  (~(rep by photos) |=([[@ud p=octs] n=@ud] (add n p.p)))
::
::  fetching.  the runtime doesn't follow redirects, so we do
::
++  web
  |=  url=@t
  ^-  ?
  |(=('http://' (end [3 7] url)) =('https://' (end [3 8] url)))
++  fetch
  |=  [eyre-id=@ta hops=@ud url=@t]
  ^-  card
  :*  %pass  /fetch/[eyre-id]/(scot %ud hops)/(scot %t url)  %arvo  %i
      %request
      :^  %'GET'  (keep-escapes url)
        :~  ['user-agent' 'Mozilla/5.0 (compatible; Savor)']
            ['accept' 'text/html,image/*;q=0.9,*/*;q=0.8']
        ==
      ~
      *outbound-config:iris
  ==
++  fetched
  |=  [eyre-id=@ta hops=@ud url=@t res=client-response:iris]
  ^-  (list card)
  =/  give  (cury give-simple-payload:app:server eyre-id)
  ?:  ?=(%progress -.res)  ~
  ?:  ?=(%cancel -.res)  (give [[502 ~] ~])
  =*  hed  response-header.res
  ?:  ?=(?(%301 %302 %303 %307 %308) status-code.hed)
    =/  to  (get-header:http 'location' headers.hed)
    ?:  |(?=(~ to) (gte hops 5))  (give [[502 ~] ~])
    =/  next=(unit @t)
      ?:  (web u.to)  to
      ?.  =('/' (end [3 1] u.to))  ~
      ?:  =('//' (end [3 2] u.to))  `(cat 3 'https:' u.to)
      ::  the same host: up to the third slash
      ::
      =/  t  (trip url)
      =/  i  (find "://" t)
      ?~  i  ~
      =/  rest  (slag (add 3 u.i) t)
      =/  host  (scag (fall (find "/" rest) (lent rest)) rest)
      `(rap 3 (crip (scag (add 3 u.i) t)) (crip host) u.to ~)
    ?~  next  (give [[502 ~] ~])
    [(fetch eyre-id +(hops) u.next) ~]
  ?.  =(2 (div status-code.hed 100))  (give [[502 ~[['x-status' (nu status-code.hed)]]] ~])
  ?~  full-file.res  (give [[502 ~] ~])
  ?:  (gth p.data.u.full-file.res max-page)  (give [[413 ~] ~])
  ::  never as html: it's someone else's page, on our address
  ::
  %-  give
  :_  `data.u.full-file.res
  [200 ~[['content-type' 'application/octet-stream'] ['x-content-type-options' 'nosniff']]]
::
::  +receive: a recipe someone sent.  it waits until we've looked at it
::
++  receive
  |=  j=json
  ^-  (quip card state-0)
  ?>  ?=([%o *] j)
  =/  body  (en:json:html j)
  ?>  (lte (met 3 body) 65.536)
  =/  name  (field j 'name')
  ?>  ?=([%s *] name)
  =/  from  (skim ~(val by gifts) |=(g=gift =(from.g src.bowl)))
  ?>  &((lth (lent from) max-each) (lth ~(wyt by gifts) max-gifts))
  :-  (tell (rap 3 (scot %p src.bowl) ' sent you a recipe: ' (end [3 80] p.name) ~) '/')
  %=  state
    next   +(next)
    rev    +(rev)
    gifts  (~(put by gifts) next [src.bowl now.bowl body])
  ==
::
++  tell
  |=  [text=@t go=@t]
  ^-  (list card)
  ?.  .^(? %gu /(scot %p our.bowl)/hark/(scot %da now.bowl)/$)  ~
  =/  act=hark-action-1
    :*  %new-yarn  &  &
        [~ ~ q.byk.bowl /savor/(scot %da now.bowl)]
        ~[text]
        /apps/savor
        ~
    ==
  [%pass /hark %agent [our.bowl %hark] %poke %hark-action-1 !>(act)]~
++  pals
  ^-  (list @p)
  ?.  .^(? %gu /(scot %p our.bowl)/pals/(scot %da now.bowl)/$)  ~
  (sort ~(tap in .^((set ship) %gx /(scot %p our.bowl)/pals/(scot %da now.bowl)/targets/noun)) aor)
::
::  +foreign: did some other site's page send this?  hosted ships are often
::  neighbours on one domain, so being on the same site isn't enough
::
++  foreign
  |=  hed=header-list:http
  ^-  ?
  =/  sfs  (get-header:http 'sec-fetch-site' hed)
  ?^  sfs  !=('same-origin' u.sfs)
  =/  org  (get-header:http 'origin' hed)
  ?~  org  |
  =/  host  (get-header:http 'host' hed)
  ?~  host  &
  ?&  !=(u.org (cat 3 'http://' u.host))
      !=(u.org (cat 3 'https://' u.host))
  ==
::
++  manifest
  ^-  json
  =,  enjs:format
  =/  icon
    |=  [src=@t size=@t]
    (pairs ~[src+s+src sizes+s+size type+s+'image/png' purpose+s+'any maskable'])
  %-  pairs
  :~  name+s+'Savor'
      ['short_name' s+'Savor']
      ['start_url' s+'/apps/savor']
      scope+s+'/apps/savor'
      display+s+'standalone'
      ['background_color' s+'#0b0805']
      ['theme_color' s+'#0b0805']
      icons+a+~[(icon '/apps/savor/icon' '192x192') (icon '/apps/savor/icon-512' '512x512')]
  ==
::
::  json
::
++  field
  |=  [j=json k=@t]
  ^-  json
  ?.  ?=([%o *] j)  ~
  (fall (~(get by p.j) k) ~)
++  object
  |=  [body=(unit octs) max=@ud]
  ^-  (unit json)
  ?~  body  ~
  ?:  (gth p.u.body max)  ~
  =/  j  (de:json:html q.u.body)
  ?~  j  ~
  ?.(?=([%o *] u.j) ~ j)
++  parse-rec
  |=  body=(unit octs)
  ^-  (unit rec)
  =/  j  (object body 65.536)
  ?~  j  ~
  =/  k  (field u.j 'kind')
  =/  b  (field u.j 'b')
  ?.  &(?=([%s *] k) ?=([%o *] b))  ~
  ?.  ?=(kind p.k)  ~
  `[p.k now.bowl (en:json:html b)]
++  nu  |=(n=@ud `@t`(crip (a-co:co n)))
++  ms  |=(d=@da `@t`(nu (unm:chrono:userlib d)))
++  timers-cord
  ^-  @t
  =/  rows=(list @t)
    %+  turn  ~(tap by timers)
    |=  [id=@ta t=timer]
    (rap 3 '{"id":"' id '","at":' ?~(at.t 'null' (ms u.at.t)) ',"b":' body.t '}' ~)
  (rap 3 '[' (rap 3 (join ',' rows)) ']' ~)
::  +state-cord: bodies are kept as encoded json, so they go in as they are
::
++  state-cord
  ^-  @t
  =/  rows=(list @t)
    %+  turn  ~(tap by recs)
    |=  [id=@ud r=rec]
    (rap 3 '{"id":' (nu id) ',"kind":"' kind.r '","at":' (ms at.r) ',"b":' body.r '}' ~)
  =/  gs=(list @t)
    %+  turn  ~(tap by gifts)
    |=  [id=@ud g=gift]
    (rap 3 '{"id":' (nu id) ',"from":"' (scot %p from.g) '","at":' (ms at.g) ',"b":' body.g '}' ~)
  =/  ls=(list @t)
    (turn ~(tap by links) |=([t=@ta n=@ud] (rap 3 '"' (nu n) '":"' t '"' ~)))
  %+  rap  3
  :~  '{"ship":"'  (scot %p our.bowl)  '","rev":'  (nu rev)  ',"settings":'  settings
      ',"room":'  (nu (sub max-photos (min used max-photos)))
      ',"pals":'  (en:json:html a+(turn pals |=(p=@p s+(scot %p p))))
      ',"timers":'  timers-cord
      ',"links":{'  (rap 3 (join ',' ls))
      '},"gifts":['  (rap 3 (join ',' gs))
      '],"recs":['  (rap 3 (join ',' rows))  ']}'
  ==
::
::  +keep-escapes: the runtime decodes a url's %xx and sends them bare,
::  which spoils the signature; escape the % itself
::
++  keep-escapes
  |=  url=@t
  ^-  @t
  (rap 3 (turn (rip 3 url) |=(c=@ ?:(=('%' c) '%25' c))))
--

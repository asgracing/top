import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { createTrackScenes } from '../../src/shared/track-scenes.js'

// The pictures must show the same weather as the forecast in the race calendar, so the real forecast code is used.
const data = readFileSync(new URL('../../src/v3/sport/data.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const forecast = data.slice(data.indexOf('  function forecastInput13('), data.indexOf('\nreturn weatherLink\n'))
const ctx = {document:{addEventListener() {}}, t:ru=>ru}
vm.runInNewContext(forecast, ctx)
const resolve = k => ['monza','laguna_seca','spa','monzaTG'].includes(k) ? k+'.jpg' : null
const create = (innerWidth=1440,connection={}) =>
  createTrackScenes(resolve,ctx.weatherLink.scene,{innerWidth,navigator:{connection}})
const scenes = create()
const race = {
  track_code:'laguna_seca',
  game_time:{code:'evening'},
  weather:{rain_level:.12,cloud_level:.49,weather_randomness:5},
  session:{practice_duration_minutes:60,practice_time_multiplier:3,qualifying_duration_minutes:20,
    race_duration_minutes:60,time_multiplier:3}
}

test('Laguna Seca 12% setting produces the same 47.2% band everywhere',()=>{
  const key='laguna_seca-evening-light-rain'
  assert.match(ctx.weatherLink(race),/47,2%/)
  assert.equal(scenes.key(race),key)
  for(const markup of [scenes.calendar(race),scenes.thumb(race),scenes.cover(race),scenes.cover(race,null,true)]){
    assert.ok(markup.includes(key))
  }
  assert.match(scenes.cover(race),/\/640\//)
  assert.match(scenes.cover(race,null,true),/\/1080\//)
})

test('Summary and detailed runs agree across variable, fixed and absent precipitation',()=>{
  for(const rain_level of [0,.01,.12,.23,.5,1]){
    for(const weather_randomness of [0,1,5]){
      const event={...race,weather:{rain_level,cloud_level:.71,weather_randomness}}
      const input=ctx.forecastInput13(event)
      const risk=ctx.simulateWeather13(input).at(-1).risk
      assert.equal(ctx.raceRisk13(input),risk)
      assert.equal(ctx.weatherLink.scene(event),ctx.forecastBand13(risk,.71))
    }
  }
})

test('Weather bands and ACC times are independent of local date',()=>{
  assert.equal(ctx.forecastBand13(.249,.64),'dry')
  assert.equal(ctx.forecastBand13(.249,.65),'overcast')
  assert.equal(ctx.forecastBand13(.25,.9),'light-rain')
  assert.equal(ctx.forecastBand13(.699,.8),'light-rain')
  assert.equal(ctx.forecastBand13(.7,.9),'heavy-rain')
  for(const code of ['morning','day','afternoon','evening','night']){
    const event={...race,game_time:{code,hour_of_day:9}}
    assert.equal(scenes.key(event),'laguna_seca-'+(code==='day'?'afternoon':code)+'-light-rain')
  }
  assert.equal(scenes.key({track:'spa',game_time:{hour_of_day:23}}),'spa-night-dry')
})

test('Historical wet flag takes precedence. No clock, forecast or track is invented',()=>{
  assert.equal(scenes.key({...race,wet:0}),'laguna_seca-evening-dry')
  assert.equal(scenes.key({track:'spa',wet:1,finished_at:'2026-12-23T23:59:00Z'}),'spa-afternoon-light-rain')
  assert.equal(scenes.key({track:'spa',race_conditions:{rain:.1}}),'spa-afternoon-light-rain')
  assert.equal(scenes.key({track:'monzaTG'}),'monza-afternoon-dry')
  assert.equal(scenes.key({track:'unknown'}),null)
  assert.equal(scenes.thumb({track:'../x'}),'hidden')
})

test('No eager full images on small or metered connections and bounded background choices',()=>{
  const small=create(390)
  const low=create(1920,{saveData:true})
  assert.match(small.cover(race,null,true),/\/640\//)
  assert.match(low.background('spa.jpg',0),/\/640\//)
  assert.doesNotMatch(low.thumb(race),/srcset/)
  assert.match(small.thumb(race),/loading="lazy"/)
  assert.match(small.thumb(race),/192w/)
  const variants=new Set()
  for(let i=0;i<16;i++){
    const draws=[Math.floor(i/4)/4,(i%4)/4]
    variants.add(create().background('monza.jpg',0,()=>draws.shift()))
  }
  assert.equal(variants.size,16)
  const urls=Array.from({length:32},(_,i)=>small.background('spa.jpg',i))
  assert.ok(new Set(urls).size<=4)
  assert.equal(small.header('monza.webp'),small.header('monza.webp'))
})

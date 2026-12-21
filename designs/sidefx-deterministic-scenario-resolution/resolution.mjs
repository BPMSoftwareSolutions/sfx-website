// Qualification oracle for the proposed catalogue rule. No file, clock, network or model calls.
// It consumes already verified fact references. Authenticating them is upstream of this function.
const required=['namespace','scope','invocation','input','product','policy']
const nonempty=x=>typeof x==='string' && x.trim().length>0
const ordered=xs=>[...new Set(xs)].sort()
export function resolve(facts,rules){
  const result=(status,ids=[])=>({status,ids:ordered(ids)})
  if(!Array.isArray(rules)||!rules.length)return result('NO_PROFILE')
  if(!facts || !nonempty(facts.revision) || !nonempty(facts.evidenceRevision))return result('INCOMPLETE')
  if(facts.revision!==facts.evidenceRevision)return result('STALE')
  if(!required.every(k=>nonempty(facts[k])) || !Array.isArray(facts.effects)
     || !facts.effects.every(nonempty) || !facts.observations || facts.effectInventoryComplete!==true)
    return result('INCOMPLETE')
  const matches=[],unknown=[],ids=new Set()
  for(const r of rules){
    if(!r || !nonempty(r.id) || ids.has(r.id) || !required.every(k=>nonempty(r[k]))
       || !Array.isArray(r.allowedEffects) || !r.allowedEffects.every(nonempty)
       || !Array.isArray(r.requiredEffects) || !r.requiredEffects.every(x=>nonempty(x)&&r.allowedEffects.includes(x))
       || !r.expect || typeof r.expect!=='object' || Array.isArray(r.expect)
       || !Object.keys(r.expect).length || !Object.values(r.expect).every(nonempty))
      return result('INVALID_RULESET')
    ids.add(r.id)
    if(required.some(k=>facts[k]!==r[k]))continue
    if(facts.effects.some(e=>!r.allowedEffects.includes(e))||r.requiredEffects.some(e=>!facts.effects.includes(e)))continue
    let missing=false,contradiction=false
    for(const [key,value] of Object.entries(r.expect)){
      if(!Object.hasOwn(facts.observations,key)||!nonempty(facts.observations[key])) missing=true
      else if(facts.observations[key]!==value)contradiction=true
    }
    if(!contradiction)(missing?unknown:matches).push(r.id)
  }
  // An accepted obligation is never silently replaced by a fresh guess.
  if(facts.acceptedId!==undefined){
    if(matches.includes(facts.acceptedId))return result('RETAINED',[facts.acceptedId])
    if(unknown.includes(facts.acceptedId))return result('INCOMPLETE',[facts.acceptedId])
    return result('CONFLICT',[facts.acceptedId])
  }
  if(matches.length>1)return result('AMBIGUOUS',matches)
  if(unknown.length)return result('INCOMPLETE',[...unknown,...matches])
  return matches.length===1?result('PROPOSED',matches):result('NO_MATCH')
}

# Lookup: what a remark is about, and where the answer is

Match the user's remark to the nearest topic below by its examples. Answer from that topic, plus its parents (the lines above it in the tree). If two topics fit about equally, use both.

Every topic always includes the root, **Match**: the score, the minute and the price.

**What the codes mean**
- `type:` is an event's type.
- `flag:` is an id in `matchCentreEventTypeJson`, found in an event's `satisfiedEventsTypes`.
- `qual:` is a qualifier.
- `stat:` is a team stat keyed by minute; `pstat:` is a player stat keyed by minute.
- These names are all fields of `matchCentreData` on the WhoScored match centre page.
- When you can't read that data, use the page's own visible tabs (match stats, chalkboard, player stats) for the same figures.

**Pages other than the live match centre**
- `ws_report` is `/matches/{id}/matchreport/…`
- `ws_h2h` is `/matches/{id}/show/…`
- `ws_preview` is `/matches/{id}/preview/…`
- `ws_team` is `/teams/{id}/statistics/…`
- `ws_referee` is `/refereesfeed/{stageId}/tournamentstatsbyreferee (feed) or /referees/{id}/show (embedded)`
- `ws_season` is `/statisticsfeed/1/getteamstatistics and getplayerstatistics (feeds)`
- Use one only when the answer needs it, and open it in a new tab once.

## Match (`match`)
Root. Always included: score, minute, possession and shots, a momentum proxy. Market price is attached to every answer, not a node.
Sounds like: “what's going on”; “how is the game going”
- score and newest event minute; cards so far: `type:Goal` `type:Card` `flag:yellowCard` `flag:redCard`
- possession, shots, shots on target so far: `stat:possession` `stat:shotsTotal` `stat:shotsOnTarget`
- momentum proxy, last 10 min: touches with x>=66.7 plus shots, per team: `flag:touches` `flag:shotsTotal`

### Shape and block (`shape`)
Sounds like: “they're sitting deep”; “their shape looks off”; “they've gone to a back five”
- mean touch position (x, y) per player, both teams: `flag:touches`
- current formation and who is in which slot: `other:formations`

### Formation and changes (`shape.formation`)
Parents: Shape and block
Sounds like: “switched to a back three”; “they've gone 4-4-2 now”; “the sub changed the shape”
- formation timeline: name, start and end minute, slots: `other:formations` `type:FormationSet` `type:FormationChange`
- substitutions with minute: `type:SubstitutionOn` `type:SubstitutionOff`

### Defensive line height (`shape.line_height`)
Parents: Shape and block
Sounds like: “high line”; “they're defending on the halfway line”; “line keeps dropping”
- mean touch x of the back-line players (roles from formation slots): `flag:touches` `other:formations`
- mean x of defensive actions by half; offsides provoked: `type:Tackle` `type:Interception` `type:Clearance` `type:BallRecovery` `flag:offsideProvoked`

### Low block / parking the bus (`shape.low_block`)
Parents: Shape and block, Territory / field tilt
Sounds like: “parking the bus”; “ten men behind the ball”; “can't break them down”
- opponent touches with x>=66.7; own defensive actions with x<33: `flag:touches` `type:Tackle` `type:Interception` `type:Clearance`
- possession, clearances: `stat:possession` `stat:clearances`

### Width and compactness (`shape.width`)
Parents: Shape and block
Sounds like: “they're really narrow”; “stretching them wide”; “gaps between the lines”
- spread of players' mean touch y (width) and x (depth), per team: `flag:touches`
- pocket passes against: successful forward passes ending x 55-83, y 30-70: `type:Pass` `qual:PassEndX` `qual:PassEndY` `flag:passAccurate`

### Pressing (`pressing`)
Sounds like: “they're pressing high”; “no press at all”; “pressing really well”
- ball wins (recoveries, interceptions, won tackles) by third of the pitch, by x: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon`
- interceptions and successful tackles so far: `stat:interceptions` `stat:tackleSuccessful`

### High ball-wins (`pressing.high_regains`)
Parents: Pressing
Sounds like: “winning it back high up”; “forcing turnovers in their half”
- ball wins with x>=60 per team, last 15 min against the match: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon`

### Press intensity (passes allowed per defensive action) (`pressing.ppda`)
Parents: Pressing
Sounds like: “letting them play out”; “not closing anyone down”; “intense press”
- opponent passes starting in their own 60% (x<60) per defensive action there (tackles, interceptions, challenges, fouls committed), by 15-min window: `type:Pass` `type:Tackle` `type:Interception` `type:Challenge` `flag:foulCommitted`

### Build-up under pressure (`pressing.build_up`)
Parents: Pressing, Long balls / direct play
Sounds like: “keeper keeps going long”; “can't play out from the back”; “panicking at the back”
- goal kicks and how many go long; keeper pass length: `qual:GoalKick` `qual:Longball` `qual:Length`
- losses in own third (x<33): dispossessed, bad touches, failed passes; pass accuracy there: `type:Dispossessed` `flag:turnover` `flag:passInaccurate` `flag:passAccurate`

### Counter-press (`pressing.counterpress`)
Parents: Pressing, Transitions
Sounds like: “win it straight back”; “gegenpress”; “counter-pressing”
- ball wins within 5 s of the same team losing it: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `type:Dispossessed` `flag:turnover` `flag:passInaccurate`

### Attacking route (`route`)
Sounds like: “how are they attacking”; “where are the attacks coming from”
- share of touches with x>=66.7 by side: left, centre, right (y bands): `flag:touches`
- successful passes ending in the final third: `flag:successfulFinalThirdPasses`
- check against WhoScored's own attack sides (from `ws_report`)

### Down the flanks (`route.flanks`)
Parents: Attacking route
Sounds like: “everything down the left”; “attacking the right side”; “overloading the wing”
- touches with x>=66.7 by side per team, last 15 min against the match: `flag:touches`

### Crossing (`route.crosses`)
Parents: Attacking route, Box presence
Sounds like: “just lumping crosses in”; “cross after cross”
- crosses and accurate crosses; where they come from and where they land: `qual:Cross` `flag:passCrossAccurate` `flag:passCrossInaccurate` `qual:PassEndX` `qual:PassEndY`
- aerial duels won in the box: `flag:duelAerialWon`

### Through the middle (`route.central`)
Parents: Attacking route
Sounds like: “playing through the lines”; “through balls”; “finding the pockets”
- pocket passes; through balls; successful final-third passes through the centre (end y 33-67): `type:Pass` `qual:Throughball` `flag:passThroughBallAccurate` `flag:passThroughBallInaccurate` `flag:successfulFinalThirdPasses` `qual:PassEndY`

### Long balls / direct play (`route.long_balls`)
Parents: Attacking route
Sounds like: “going direct”; “hoofing it”; “long balls to the striker”
- long balls and accurate long balls; where from and to whom: `qual:Longball` `flag:passLongBallAccurate` `flag:passLongBallInaccurate` `qual:PassEndX` `qual:PassEndY`

### Set pieces (`route.set_pieces`)
Parents: Attacking route, Chance quality
Sounds like: “dangerous from corners”; “set piece threat”; “free kick in a good spot”
- corners and free kicks taken: `flag:cornerAwarded` `qual:CornerTaken` `qual:FreekickTaken` `stat:cornersTotal`
- shots from set pieces and corners: `flag:shotSetPiece` `qual:FromCorner` `qual:SetPiece`
- box touches within 8 s of a corner or free kick: `flag:touches` `qual:CornerTaken` `qual:FreekickTaken`
- season goals by situation (set piece share) (from `ws_team`)

### Box presence (`box`)
Sounds like: “nobody in the box”; “bodies in the box”; “they're getting in the box”
- touches in the box (x>=83, 21<=y<=79) per team, by window: `flag:touches`

### Runs into the box by role (`box.runs_by_role`)
Parents: Box presence, One player
Sounds like: “midfielders arriving late”; “full-backs getting in the box”; “centre-backs going up”
- box touches split by role: midfielders and full-backs, centre-backs, forwards (role from formation slot; a sub takes the slot he fills): `flag:touches` `other:formations`

### Box entries (`box.entries`)
Parents: Box presence, Attacking route
Sounds like: “can't get into the box”; “keep getting to the edge”; “passes into the area”
- passes ending in the box and their success rate; box touches that follow a take-on: `type:Pass` `qual:PassEndX` `qual:PassEndY` `flag:passAccurate` `flag:passInaccurate` `type:TakeOn`

### Striker isolated (`box.striker_isolated`)
Parents: Box presence, One player
Sounds like: “striker is on his own”; “no support for the nine”
- the striker's touches by 15-min window; his box touches against the team's: `pstat:touches` `flag:touches` `other:formations`
- the striker's touch map: `flag:touches`

### Transitions (`transitions`)
Sounds like: “dangerous on the break”; “end to end”
- fast transitions per team: ball won, then the same team reaches x>=66.7 within 10 s without losing it: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `flag:touches`

### Counter-attacks (`transitions.counters`)
Parents: Transitions
Sounds like: “counter after counter”; “lethal on the break”
- fast transitions, and those ending in a shot: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `flag:shotsTotal`
- shots WhoScored tags as counter-attacks: `flag:shotCounter` `qual:FastBreak`

### Exposed at the back (`transitions.exposed`)
Parents: Transitions, Defensive line height
Sounds like: “wide open at the back”; “full-backs too high”; “getting caught out”
- opponent fast transitions against, and where the ball was lost: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `type:Dispossessed` `flag:turnover` `flag:passInaccurate`
- mean touch x of the full-backs: `flag:touches` `other:formations`

### Turnovers / losing the ball (`transitions.turnovers`)
Parents: Transitions
Sounds like: “keep giving it away”; “sloppy in possession”; “dispossessed again”
- losses by zone and player: dispossessed, bad touches, failed passes: `type:Dispossessed` `flag:turnover` `flag:passInaccurate` `stat:dispossessed`
- errors leading to a shot or goal: `flag:errorLeadsToShot` `flag:errorLeadsToGoal`

### Chance quality (`chances`)
Sounds like: “they've had the better chances”; “lots of shots but nothing clear”
- shots, on target, big chances, per team: `stat:shotsTotal` `stat:shotsOnTarget` `qual:BigChance`
- shots by zone: six-yard box, penalty area, outside: `flag:shotSixYardBox` `flag:shotPenaltyArea` `flag:shotOboxTotal`

### Big chances (no match xG) (`chances.xg`)
Parents: Chance quality
Sounds like: “should be winning on chances”; “deserved a goal”; “big chance missed”
- big chances per team and by half: created, scored, missed: `qual:BigChance` `qual:BigChanceCreated` `type:Goal`
- the best shots: minute, player, zone, body part, situation: `flag:shotsTotal` `qual:Zone` `flag:shotHead` `flag:shotRightFoot` `flag:shotLeftFoot` `flag:shotOpenPlay` `flag:shotCounter` `flag:shotSetPiece`
- season xG, goals minus xG and xG per shot for both teams (from `ws_season`)

### Shot volume vs quality (`chances.shot_quality`)
Parents: Chance quality
Sounds like: “shooting from distance”; “lots of speculative shots”; “shots from inside the box”
- shots inside and outside the box, blocked, on target: `flag:shotSixYardBox` `flag:shotPenaltyArea` `flag:shotOboxTotal` `flag:shotBlocked` `flag:shotOnTarget` `stat:shotsBlocked`
- shots by situation: open play, counter, set piece: `flag:shotOpenPlay` `flag:shotCounter` `flag:shotSetPiece`

### Finishing (`chances.finishing`)
Parents: Chance quality
Sounds like: “wasteful finishing”; “clinical”; “hit the post”
- goals against shots on target and big chances; woodwork: `type:Goal` `stat:shotsOnTarget` `qual:BigChance` `flag:shotOnPost` `stat:shotsOnPost`
- where the shots went in the goal mouth: `other:shotZones` `qual:GoalMouthY` `qual:GoalMouthZ`
- season goals minus xG for the top shooters (from `ws_season`)

### Goalkeeping (`chances.goalkeeping`)
Parents: Chance quality
Sounds like: “keeper is having a blinder”; “keeper should've saved that”; “shaky keeper”
- saves, and saves from inside the box against outside: `flag:keeperSaveTotal` `flag:keeperSaveInTheBox` `flag:saveObox` `type:Save`
- high claims, punches, parries into danger: `flag:keeperClaimHighWon` `flag:punches` `flag:parriedDanger` `qual:HighClaim`
- shots on target faced and where they were aimed: `flag:shotOnTarget` `qual:GoalMouthY` `qual:GoalMouthZ`

### A player's shooting (`chances.player_shooting`)
Parents: Chance quality, One player
Sounds like: “he keeps shooting”; “his shots are all over the place”
- that player's shots: count, on target, zone, body part, big chances: `flag:shotsTotal` `flag:shotOnTarget` `qual:Zone` `qual:BigChance` `pstat:shotsTotal`
- his season xG, xG per 90 and shots (from `ws_season`)

### One player (`player`)
Sounds like: “Saka is everywhere”; “what's he doing today”; “he's been quiet”
- that player's touches, passes and rating so far: `pstat:touches` `pstat:passesTotal` `pstat:ratings`
- his touch map: `flag:touches`

### Involvement (`player.involvement`)
Parents: One player
Sounds like: “he's not in the game”; “always on the ball”; “disappeared”
- touches, passes and rating by 15-min window: `pstat:touches` `pstat:passesTotal` `pstat:ratings`
- touch map: `flag:touches`
- his season passes per game and rating (from `ws_season`)

### Season form (`player.season_form`)
Parents: One player
Sounds like: “he's been in form”; “hasn't scored in ages”
- season goals, assists, rating, xG; match-by-match line (from `ws_season`)

### Tempo and control (`tempo`)
Sounds like: “who's in control”; “slow game”; “they're dominating”
- possession and passes so far: `stat:possession` `stat:passesTotal`
- momentum proxy: touches with x>=66.7 plus shots per team, by 5-min block: `flag:touches` `flag:shotsTotal`

### Momentum swing (`tempo.momentum`)
Parents: Tempo and control
Sounds like: “momentum has shifted”; “they're on top now”; “wave after wave”
- momentum proxy, last 10-15 min against before; second half against first: `flag:touches` `flag:shotsTotal`

### Territory / field tilt (`tempo.territory`)
Parents: Tempo and control
Sounds like: “camped in their half”; “all one way”
- share of touches with x>=66.7 by window; corners won: `flag:touches` `flag:cornerAwarded` `stat:cornersTotal`

### Possession and passing (`tempo.possession`)
Parents: Tempo and control
Sounds like: “keeping the ball well”; “sterile possession”; “passing it around the back”
- possession, accurate passes, pass success: `stat:possession` `stat:passesAccurate` `stat:passSuccess`
- share of passes ending in each third (sterile possession = few ending in the final third): `flag:finalThird` `flag:midThird` `flag:defensiveThird`
- season possession for both teams (from `ws_season`)

### Game state (`tempo.game_state`)
Parents: Tempo and control
Sounds like: “they're happy with a draw”; “need a goal now”; “killing the game”
- score and minute: `type:Goal`
- shots second half against first: `flag:shotsTotal`
- standings and form of both teams (from `ws_h2h`)

### Stoppages and time-wasting (`tempo.stoppages`)
Parents: Tempo and control, Discipline and referee
Sounds like: “time-wasting”; “so many stoppages”; “no rhythm to this game”
- fouls, throw-ins, free kicks, offsides: `stat:foulsCommited` `stat:throwInsTotal` `qual:FreekickTaken` `flag:offsideGiven`
- gaps between consecutive events; substitutions; added time per half: `type:SubstitutionOn` `other:periodEndMinutes`

### Discipline and referee (`discipline`)
Sounds like: “getting heated”; “the ref is losing control”
- fouls, yellows, reds per team: `flag:foulCommitted` `flag:yellowCard` `flag:redCard` `stat:foulsCommited` `type:Card`

### Cards and card risk (`discipline.cards`)
Parents: Discipline and referee
Sounds like: “he's on a yellow”; “someone's getting sent off”; “card coming”
- cards with minute and player; players on a yellow still on the pitch: `type:Card` `flag:yellowCard` `flag:secondYellow` `flag:redCard` `type:SubstitutionOff`
- fouls committed per player: `flag:foulCommitted`
- season cards for those players (from `ws_season`)

### Referee tendencies (`discipline.referee`)
Parents: Discipline and referee
Sounds like: “ref is letting everything go”; “card-happy ref”; “ref gives nothing”
- fouls per card in this match: `flag:foulCommitted` `type:Card`
- the referee's fouls, yellows, reds and penalties per game (from `ws_referee`)

### Penalties and VAR (`discipline.penalties_var`)
Parents: Discipline and referee, Chance quality
Sounds like: “that's a penalty”; “VAR check”; “should have been a pen”
- penalties won, conceded, scored, missed; disallowed goals: `flag:penaltyWon` `flag:penaltyConceded` `flag:penaltyScored` `flag:penaltyMissed`
- the referee's penalties per game (from `ws_referee`)

### Foul patterns (`discipline.fouls`)
Parents: Discipline and referee
Sounds like: “tactical fouls”; “fouling him every time”; “cynical”
- fouls committed by player and zone; who is being fouled; fouls with x>=66.7 against: `flag:foulCommitted` `flag:foulGiven` `type:Foul`

### Matchups (`matchups`)
Sounds like: “battle between those two”; “matchup is key”
- duels per team: aerials, tackles, take-ons: `stat:aerialsWon` `stat:tackleSuccessful` `stat:dribblesWon` `type:Aerial` `type:Tackle` `type:TakeOn`

### Player v player (`matchups.player_v_player`)
Parents: Matchups, One player
Sounds like: “Gabriel and Solanke going at it”; “he's winning every battle with him”
- events where the two players meet: take-on against tackle or challenge, aerial pairs, fouls, linked by WhoScored's related-event ids: `type:TakeOn` `type:Tackle` `type:Challenge` `type:Aerial` `type:Foul` `qual:OppositeRelatedEvent` `other:relatedEventId`
- each player's duels won: `flag:dribbleWon` `flag:tackleWon` `flag:duelAerialWon`

### Flank duel (full-back v winger) (`matchups.flank`)
Parents: Matchups, Down the flanks
Sounds like: “Saka keeps beating his man”; “full-back is getting roasted”
- take-ons, tackles and challenges on that side between the two players: `type:TakeOn` `type:Tackle` `type:Challenge` `flag:dribbleWon` `flag:dribbleLost` `flag:challengeLost`
- both players' touch maps: `flag:touches`

### Aerial battle (`matchups.aerial`)
Parents: Matchups
Sounds like: “winning everything in the air”; “big man up top”
- aerial duels won and lost by player and zone: `flag:duelAerialWon` `flag:duelAerialLost` `stat:aerialsWon` `stat:aerialsTotal`

### Team head-to-head (`matchups.team_h2h`)
Parents: Matchups
Sounds like: “they always beat them”; “bogey team”
- last six meetings: results and goals (from `ws_h2h`)

### Style v style (`matchups.style`)
Parents: Matchups, Tempo and control
Sounds like: “they hate playing against a low block”; “possession team vs counter team”
- each team's strengths, weaknesses and style labels (from `ws_h2h`)
- season possession, long balls, crosses and shots per game for both (from `ws_season`)

### Fatigue / physical (`fatigue`)
Sounds like: “they look tired”; “legs have gone”
- work-rate proxy per team by 15-min window: defensive actions, ball wins and take-ons. No distance or sprint data exists: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `type:TakeOn` `type:Challenge`

### Second-half drop-off (`fatigue.drop_off`)
Parents: Fatigue / physical, Pressing
Sounds like: “they've stopped pressing”; “fading badly”
- ball wins, high ball wins (x>=60) and tackles attempted by 15-min window; second half against first: `type:BallRecovery` `type:Interception` `type:Tackle` `flag:interceptionAll` `flag:tackleWon` `stat:tacklesTotal`

### A tired player (`fatigue.player`)
Parents: Fatigue / physical, One player
Sounds like: “he's cramping”; “he looks knackered”; “should be subbed”
- that player's touches and duels by 15-min window; minutes played: `pstat:touches` `flag:touches` `type:SubstitutionOn`
- his minutes in recent matches (from `ws_season`)

### Schedule and rest (`fatigue.schedule`)
Parents: Fatigue / physical
Sounds like: “played midweek”; “third game in a week”
- both teams' recent fixtures and days since the last one (from `ws_h2h`)

### Subs and bench (`fatigue.subs`)
Parents: Fatigue / physical, Formation and changes
Sounds like: “needs fresh legs”; “strong bench”; “subs changed it”
- substitutions made with minute; what each sub has done since (touches, rating): `type:SubstitutionOn` `type:SubstitutionOff` `pstat:touches` `pstat:ratings`
- who is still on the bench: `other:players`

package livestore

import "github.com/redis/go-redis/v9"

var voteScript = redis.NewScript(`
if redis.call('SADD', KEYS[1], ARGV[1]) == 0 then return {0} end
redis.call('HINCRBY', KEYS[2], ARGV[2], 1)
if ARGV[3] ~= '' then redis.call('HINCRBY', KEYS[3], ARGV[3], 1) end
return {1, redis.call('SCARD', KEYS[1]), redis.call('HGETALL', KEYS[2])}
`)

var undoScript = redis.NewScript(`
if redis.call('SREM', KEYS[1], ARGV[1]) == 0 then return 0 end
redis.call('HINCRBY', KEYS[2], ARGV[2], -1)
if ARGV[3] ~= '' then redis.call('HINCRBY', KEYS[3], ARGV[3], -1) end
return 1
`)

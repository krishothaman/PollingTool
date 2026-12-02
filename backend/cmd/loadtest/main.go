package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"net/http"
	"net/http/cookiejar"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

type pollView struct {
	Poll struct {
		Options []struct {
			ID string `json:"id"`
		} `json:"options"`
	} `json:"poll"`
	Total int64 `json:"total"`
}

func main() {
	base := flag.String("base", "http://localhost:8080", "backend base URL")
	pollID := flag.String("poll", "", "poll ID to vote on")
	voters := flag.Int("voters", 300, "number of distinct voters")
	concurrency := flag.Int("concurrency", 50, "votes in flight at once")
	repeat := flag.Int("repeat", 0, "extra votes sent by voter 1 with the same cookie (each must be 409)")
	watch := flag.Bool("watch", false, "also watch the poll over WebSocket")
	origin := flag.String("origin", "http://localhost:5173", "Origin header for the WebSocket")
	flag.Parse()
	if *pollID == "" {
		fmt.Fprintln(os.Stderr, "-poll is required")
		os.Exit(2)
	}
	*base = strings.TrimRight(*base, "/")

	view, err := getView(http.DefaultClient, *base, *pollID)
	if err != nil {
		fail("fetching poll: %v", err)
	}
	if len(view.Poll.Options) == 0 {
		fail("poll has no options")
	}
	startTotal := view.Total

	var lastWSTotal int64 = -1
	var wsMu sync.Mutex
	if *watch {
		wsURL := "ws" + strings.TrimPrefix(*base, "http") + "/ws/polls/" + *pollID
		conn, _, err := websocket.DefaultDialer.Dial(wsURL, http.Header{"Origin": {*origin}})
		if err != nil {
			fail("websocket: %v", err)
		}
		defer conn.Close()
		go func() {
			for {
				_, raw, err := conn.ReadMessage()
				if err != nil {
					return
				}
				var m struct {
					Type  string `json:"type"`
					Total *int64 `json:"total"`
				}
				if json.Unmarshal(raw, &m) == nil && m.Total != nil {
					wsMu.Lock()
					lastWSTotal = *m.Total
					wsMu.Unlock()
				}
			}
		}()
	}

	statuses := map[int]int{}
	var mu sync.Mutex
	record := func(code int) {
		mu.Lock()
		statuses[code]++
		mu.Unlock()
	}

	sem := make(chan struct{}, *concurrency)
	var wg sync.WaitGroup
	start := time.Now()
	for i := range *voters {
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer func() { <-sem; wg.Done() }()
			jar, _ := cookiejar.New(nil)
			client := &http.Client{Jar: jar, Timeout: 30 * time.Second}
			option := view.Poll.Options[i%len(view.Poll.Options)].ID
			record(vote(client, *base, *pollID, option))
			if i == 0 {
				for range *repeat {
					record(vote(client, *base, *pollID, option))
				}
			}
		}()
	}
	wg.Wait()
	elapsed := time.Since(start)

	codes := make([]int, 0, len(statuses))
	for c := range statuses {
		codes = append(codes, c)
	}
	sort.Ints(codes)
	for _, c := range codes {
		fmt.Printf("%d: %d\n", c, statuses[c])
	}
	fmt.Printf("time: %v (%.0f votes/s)\n", elapsed.Round(time.Millisecond), float64(*voters)/elapsed.Seconds())

	after, err := getView(http.DefaultClient, *base, *pollID)
	if err != nil {
		fail("fetching poll after: %v", err)
	}
	added := after.Total - startTotal
	fmt.Printf("total: %d (added %d)\n", after.Total, added)

	ok := statuses[201] == *voters && statuses[409] == *repeat && len(statuses) <= 2 && added == int64(*voters)
	if *watch {
		time.Sleep(time.Second)
		wsMu.Lock()
		fmt.Printf("websocket last total: %d\n", lastWSTotal)
		ok = ok && lastWSTotal == after.Total
		wsMu.Unlock()
	}
	if !ok {
		fail("FAIL: expected %d x 201, %d x 409 and total +%d", *voters, *repeat, *voters)
	}
	fmt.Println("PASS")
}

func vote(client *http.Client, base, pollID, option string) int {
	body, _ := json.Marshal(map[string]string{"optionId": option})
	resp, err := client.Post(base+"/api/polls/"+pollID+"/vote", "application/json", bytes.NewReader(body))
	if err != nil {
		return -1
	}
	resp.Body.Close()
	return resp.StatusCode
}

func getView(client *http.Client, base, pollID string) (*pollView, error) {
	resp, err := client.Get(base + "/api/polls/" + pollID)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("status %d", resp.StatusCode)
	}
	var v pollView
	return &v, json.NewDecoder(resp.Body).Decode(&v)
}

func fail(format string, args ...any) {
	fmt.Fprintf(os.Stderr, format+"\n", args...)
	os.Exit(1)
}

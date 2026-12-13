package netutil

import (
	"net"
	"sort"
	"strings"
)

type LanInfo struct {
	PrimaryIP string
	AllIPs    []string
}

type scoredIP struct {
	ip    string
	score int
}

var deprioritizedKeywords = []string{
	"vethernet",
	"wsl",
	"docker",
	"hyper-v",
	"vmware",
	"virtualbox",
	"vbox",
	"tailscale",
	"zerotier",
	"loopback",
	"npcap",
	"hamachi",
	"wireguard",
	"tun",
	"tap",
}

func DetectLANIPs() LanInfo {
	ifaces, err := net.Interfaces()
	if err != nil {
		return LanInfo{}
	}

	var candidates []scoredIP
	for _, iface := range ifaces {
		if (iface.Flags & net.FlagUp) == 0 {
			continue
		}
		if (iface.Flags & net.FlagLoopback) != 0 {
			continue
		}
		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}

		lowerName := strings.ToLower(iface.Name)
		isVirtual := false
		for _, kw := range deprioritizedKeywords {
			if strings.Contains(lowerName, kw) {
				isVirtual = true
				break
			}
		}

		for _, addr := range addrs {
			var ip net.IP
			switch v := addr.(type) {
			case *net.IPNet:
				ip = v.IP
			case *net.IPAddr:
				ip = v.IP
			}
			if ip == nil {
				continue
			}
			ip4 := ip.To4()
			if ip4 == nil || ip4.IsLoopback() || ip4.IsLinkLocalUnicast() {
				continue
			}
			// Skip 169.254.x.x explicitly just in case
			if ip4[0] == 169 && ip4[1] == 254 {
				continue
			}

			score := 0
			if !isVirtual {
				score += 100
			}
			if strings.Contains(lowerName, "wi-fi") || strings.Contains(lowerName, "wifi") || strings.Contains(lowerName, "wlan") {
				score += 40
			} else if strings.Contains(lowerName, "ethernet") || strings.Contains(lowerName, "eth") {
				score += 30
			}
			if isPrivateRFC1918(ip4) {
				score += 20
			}
			// Prefer standard home Wi-Fi 192.168.x.x or 10.x.x.x over virtual 172.16-31.x.x
			if ip4[0] == 192 && ip4[1] == 168 {
				score += 10
			} else if ip4[0] == 10 {
				score += 8
			}

			candidates = append(candidates, scoredIP{
				ip:    ip4.String(),
				score: score,
			})
		}
	}

	sort.SliceStable(candidates, func(i, j int) bool {
		if candidates[i].score != candidates[j].score {
			return candidates[i].score > candidates[j].score
		}
		return candidates[i].ip < candidates[j].ip
	})

	seen := make(map[string]bool)
	var all []string
	for _, c := range candidates {
		if !seen[c.ip] {
			seen[c.ip] = true
			all = append(all, c.ip)
		}
	}

	primary := ""
	if len(all) > 0 {
		primary = all[0]
	}

	return LanInfo{
		PrimaryIP: primary,
		AllIPs:    all,
	}
}

func isPrivateRFC1918(ip net.IP) bool {
	if ip[0] == 10 {
		return true
	}
	if ip[0] == 172 && ip[1] >= 16 && ip[1] <= 31 {
		return true
	}
	if ip[0] == 192 && ip[1] == 168 {
		return true
	}
	return false
}

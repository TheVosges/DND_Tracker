package main

import (
	"embed"
	"io/fs"
)

//go:embed all:static/dist
var embeddedFiles embed.FS

func staticSubFS() fs.FS {
	sub, err := fs.Sub(embeddedFiles, "static/dist")
	if err != nil {
		return nil
	}
	return sub
}

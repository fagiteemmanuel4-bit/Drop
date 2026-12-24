# Drop source

The `DropSource/` directory contains the readable Android and Windows source files. The complete 1.3 archive, including bundled visual and runtime assets, is split into files under `archive/` because GitHub's contents API does not support one large binary upload.

From this directory, run:

```powershell
.\archive\Assemble-Source.ps1
Expand-Archive .\Drop-Source-1.3.zip .\DropSource-1.3
```

The reconstructed archive is the original supplied `Drop-Source-1.3.zip`.

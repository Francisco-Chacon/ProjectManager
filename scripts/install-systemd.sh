#!/bin/bash
SERVICE_FILE="/etc/systemd/system/inverai-api.service"
USER=$(whoami)
PROJECT_DIR="/home/invering03/Documentos/InverAI"

echo "invering" | sudo -S tee $SERVICE_FILE > /dev/null << EOF
[Unit]
Description=InverAI API Orchestrator
After=network.target docker.service
Requires=docker.service

[Service]
Type=simple
User=$USER
WorkingDirectory=$PROJECT_DIR/apps/api-orchestrator
Environment="DATABASE_URL=postgresql://inverai:inverai_dev@localhost:5432/inverai"
Environment="NODE_ENV=production"
ExecStart=/usr/bin/node dist/main.js
Restart=always
RestartSec=5
StandardOutput=append:/tmp/inverai-api.log
StandardError=append:/tmp/inverai-api.log

[Install]
WantedBy=multi-user.target
EOF

echo "invering" | sudo -S systemctl daemon-reload
echo "✅ Service installed."
echo "  sudo systemctl start inverai-api"
echo "  sudo systemctl enable inverai-api"
echo "  sudo systemctl status inverai-api"

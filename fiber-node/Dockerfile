# Zitere's Fiber Network node (testnet), deployed on Fly.io.
FROM nervos/fiber:0.10.1

COPY config.yml /usr/local/share/zitere/config.yml
COPY start.sh /usr/local/bin/zitere-start.sh
RUN chmod +x /usr/local/bin/zitere-start.sh

ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/zitere-start.sh"]

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";
import io from "socket.io-client";
import { Badge, IconButton, TextField } from '@mui/material';
import { Button } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import styles from "../styles/videoComponent.module.css";
import server from '../environment';


const server_url = server;

var connections = {};

const peerConfigConnections = {
    "iceServers": [
        { "urls": "stun:stun.l.google.com:19302" }
    ]
}

export default function VideoMeetComponent() {

    var socketRef = useRef();
    let socketIdRef = useRef();

    let localVideoref = useRef();

    let [videoAvailable, setVideoAvailable] = useState(true);

    let [audioAvailable, setAudioAvailable] = useState(true);

    let [video, setVideo] = useState([]);

    let [audio, setAudio] = useState();

    let [screen, setScreen] = useState();

    let [showModal, setModal] = useState(false);

    let [screenAvailable, setScreenAvailable] = useState();

    let [messages, setMessages] = useState([])

    let [message, setMessage] = useState("");

    let [newMessages, setNewMessages] = useState(0);

    let [askForUsername, setAskForUsername] = useState(true);

    let [username, setUsername] = useState("");

    const videoRef = useRef([])

    let [videos, setVideos] = useState([])

    // TODO
    // if(isChrome() === false) {


    // }

    // useEffect(() => {
    //     getPermissions();
    // },[])
    useEffect(() => {
      getPermissions();

      return () => {
        // Stop local media tracks
        window.localStream?.getTracks().forEach((track) => {
          track.stop();
        });

        // Close all peer connections
        Object.values(connections).forEach((connection) => {
          connection.close();
        });

        connections = {};

        // Disconnect socket
        socketRef.current?.disconnect();

        socketRef.current = null;
      };
    }, []);

    // let getDislayMedia = () => {
    //     if (screen) {
    //         if (navigator.mediaDevices.getDisplayMedia) {
    //             navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
    //                 .then(getDislayMediaSuccess)
    //                 .then((stream) => { })
    //                 .catch((e) => console.log(e))
    //         }
    //     }
    // }
    let getDislayMedia = async () => {
      if (screen) {
        try {
          if (!navigator.mediaDevices?.getDisplayMedia) {
            console.log("Screen sharing is not supported");
            setScreen(false);
            return;
          }

          const stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
          });

          getDislayMediaSuccess(stream);
        } catch (error) {
          console.log("Screen sharing error:", error);
          setScreen(false);
        }
      } else {
        try {
          window.localStream?.getTracks().forEach((track) => track.stop());
        } catch (error) {
          console.log(error);
        }

        getUserMedia();
      }
    };

    // const getPermissions = async () => {
    //     try {
    //         const videoPermission = await navigator.mediaDevices.getUserMedia({ video: true });
    //         if (videoPermission) {
    //             setVideoAvailable(true);
    //         } else {
    //             setVideoAvailable(false);
    //         }

    //         const audioPermission = await navigator.mediaDevices.getUserMedia({ audio: true });
    //         if (audioPermission) {
    //             setAudioAvailable(true);
    //         } else {
    //             setAudioAvailable(false);
    //         }

    //         if (navigator.mediaDevices.getDisplayMedia) {
    //             setScreenAvailable(true);
    //         } else {
    //             setScreenAvailable(false);
    //         }

    //         if (videoAvailable || audioAvailable) {
    //             const userMediaStream = await navigator.mediaDevices.getUserMedia({ video: videoAvailable, audio: audioAvailable });
    //             if (userMediaStream) {
    //                 window.localStream = userMediaStream;
    //                 if (localVideoref.current) {
    //                     localVideoref.current.srcObject = userMediaStream;
    //                 }
    //             }
    //         }
    //     } catch (error) {
    //         console.log(error);
    //     }
    // };

    const getPermissions = async () => {
      let videoPermission = false;
      let audioPermission = false;

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Media devices are not supported");
        }

        // Check camera permission
        try {
          const videoStream = await navigator.mediaDevices.getUserMedia({
            video: true,
          });

          videoPermission = true;

          videoStream.getTracks().forEach((track) => track.stop());
        } catch (error) {
          videoPermission = false;
          console.log("Camera permission:", error);
        }

        // Check microphone permission
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });

          audioPermission = true;

          audioStream.getTracks().forEach((track) => track.stop());
        } catch (error) {
          audioPermission = false;
          console.log("Microphone permission:", error);
        }

        setVideoAvailable(videoPermission);
        setAudioAvailable(audioPermission);

        setScreenAvailable(!!navigator.mediaDevices.getDisplayMedia);

        // Initialize preview stream
        if (videoPermission || audioPermission) {
          const userMediaStream = await navigator.mediaDevices.getUserMedia({
            video: videoPermission,
            audio: audioPermission,
          });

          window.localStream = userMediaStream;

          if (localVideoref.current) {
            localVideoref.current.srcObject = userMediaStream;
          }
        }
      } catch (error) {
        console.log("Permission initialization error:", error);
      }
    };

    useEffect(() => {
        if (video !== undefined && audio !== undefined) {
            getUserMedia();
        }
    }, [video, audio])

    let getMedia = () => {
        setVideo(videoAvailable);
        setAudio(audioAvailable);
        connectToSocketServer();

    }




    let getUserMediaSuccess = (stream) => {
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        // window.localStream = stream
        // localVideoref.current.srcObject = stream
        window.localStream = stream;

        if (localVideoref.current) {
          localVideoref.current.srcObject = stream;
        }

        localVideoref.current.srcObject = stream;

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setVideo(false);
            setAudio(false);

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            for (let id in connections) {
                connections[id].addStream(window.localStream)

                connections[id].createOffer().then((description) => {
                    connections[id].setLocalDescription(description)
                        .then(() => {
                            socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                        })
                        .catch(e => console.log(e))
                })
            }
        })
    }

    // let getUserMedia = () => {
    //     if ((video && videoAvailable) || (audio && audioAvailable)) {
    //         navigator.mediaDevices.getUserMedia({ video: video, audio: audio })
    //             .then(getUserMediaSuccess)
    //             .then((stream) => { })
    //             .catch((e) => console.log(e))
    //     } else {
    //         try {
    //             let tracks = localVideoref.current.srcObject.getTracks()
    //             tracks.forEach(track => track.stop())
    //         } catch (e) { }
    //     }
    // }
    let getUserMedia = () => {
      if ((video && videoAvailable) || (audio && audioAvailable)) {
        navigator.mediaDevices
          .getUserMedia({
            video: video && videoAvailable,
            audio: audio && audioAvailable,
          })
          .then(getUserMediaSuccess)
          .catch((error) => {
            console.log("Get user media error:", error);
          });
      } else {
        try {
          window.localStream?.getTracks().forEach((track) => {
            track.stop();
          });

          if (localVideoref.current) {
            localVideoref.current.srcObject = null;
          }
        } catch (error) {
          console.log(error);
        }
      }
    };





    let getDislayMediaSuccess = (stream) => {
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setScreen(false)

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            getUserMedia()

        })
    }

    const pendingCandidates = {};

    // let gotMessageFromServer = (fromId, message) => {
    //     var signal = JSON.parse(message)

    //     if (fromId !== socketIdRef.current) {
    //         if (signal.sdp) {
    //             connections[fromId].setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(() => {
    //                 if (signal.sdp.type === 'offer') {
    //                     connections[fromId].createAnswer().then((description) => {
    //                         connections[fromId].setLocalDescription(description).then(() => {
    //                             socketRef.current.emit('signal', fromId, JSON.stringify({ 'sdp': connections[fromId].localDescription }))
    //                         }).catch(e => console.log(e))
    //                     }).catch(e => console.log(e))
    //                 }
    //             }).catch(e => console.log(e))
    //         }

    //         if (signal.ice) {
    //             connections[fromId].addIceCandidate(new RTCIceCandidate(signal.ice)).catch(e => console.log(e))
    //         }
    //     }
    // }
    let gotMessageFromServer = async (fromId, message) => {
      let signal;

      try {
        signal = JSON.parse(message);
      } catch (error) {
        console.log("Invalid signal:", error);
        return;
      }

      const connection = connections[fromId];

      if (!connection || fromId === socketIdRef.current) {
        return;
      }

      try {
        if (signal.sdp) {
          await connection.setRemoteDescription(
            new RTCSessionDescription(signal.sdp),
          );

          // Process pending ICE candidates
          if (pendingCandidates[fromId]) {
            for (const candidate of pendingCandidates[fromId]) {
              await connection.addIceCandidate(new RTCIceCandidate(candidate));
            }

            delete pendingCandidates[fromId];
          }

          if (signal.sdp.type === "offer") {
            const description = await connection.createAnswer();

            await connection.setLocalDescription(description);

            socketRef.current.emit(
              "signal",
              fromId,
              JSON.stringify({
                sdp: connection.localDescription,
              }),
            );
          }
        }

        if (signal.ice) {
          if (connection.remoteDescription?.type) {
            await connection.addIceCandidate(new RTCIceCandidate(signal.ice));
          } else {
            if (!pendingCandidates[fromId]) {
              pendingCandidates[fromId] = [];
            }

            pendingCandidates[fromId].push(signal.ice);
          }
        }
      } catch (error) {
        console.log("WebRTC signaling error:", error);
      }
    };




    let connectToSocketServer = () => {
        socketRef.current = io.connect(server_url, { secure: false })

        socketRef.current.on('signal', gotMessageFromServer)

        socketRef.current.on('connect', () => {
            socketRef.current.emit('join-call', window.location.href)
            socketIdRef.current = socketRef.current.id

            socketRef.current.on('chat-message', addMessage)

            socketRef.current.on("user-left", (id) => {
              setVideos((videos) =>
                videos.filter((video) => video.socketId !== id),
              );

              videoRef.current = videoRef.current.filter(
                (video) => video.socketId !== id,
              );

              if (connections[id]) {
                connections[id].close();
                delete connections[id];
              }

              delete pendingCandidates[id];
            });

            socketRef.current.on('user-joined', (id, clients) => {
                clients.forEach((socketListId) => {
                    if (
                      socketListId === socketIdRef.current ||
                      connections[socketListId]
                    )
                    return;

                    connections[socketListId] = new RTCPeerConnection(peerConfigConnections)
                    // Wait for their ice candidate       
                    connections[socketListId].onicecandidate = function (event) {
                        if (event.candidate != null) {
                            socketRef.current.emit('signal', socketListId, JSON.stringify({ 'ice': event.candidate }))
                        }
                    }

                    // Wait for their video stream
                    connections[socketListId].onaddstream = (event) => {
                        let videoExists = videoRef.current.find(video => video.socketId === socketListId);

                        if (videoExists) {
                            // Update the stream of the existing video
                            setVideos(videos => {
                                const updatedVideos = videos.map(video =>
                                    video.socketId === socketListId ? { ...video, stream: event.stream } : video
                                );
                                videoRef.current = updatedVideos;
                                return updatedVideos;
                            });
                        } else {
                            let newVideo = {
                                socketId: socketListId,
                                stream: event.stream,
                                autoplay: true,
                                playsinline: true
                            };

                            setVideos(videos => {
                                const updatedVideos = [...videos, newVideo];
                                videoRef.current = updatedVideos;
                                return updatedVideos;
                            });
                        }
                    };


                    // Add the local video stream
                    if (window.localStream !== undefined && window.localStream !== null) {
                        connections[socketListId].addStream(window.localStream)
                    } else {
                        let blackSilence = (...args) => new MediaStream([black(...args), silence()])
                        window.localStream = blackSilence()
                        connections[socketListId].addStream(window.localStream)
                    }
                })

                if (id === socketIdRef.current) {
                    for (let id2 in connections) {
                        if (id2 === socketIdRef.current) continue

                        try {
                            connections[id2].addStream(window.localStream)
                        } catch (e) { }

                        connections[id2].createOffer().then((description) => {
                            connections[id2].setLocalDescription(description)
                                .then(() => {
                                    socketRef.current.emit('signal', id2, JSON.stringify({ 'sdp': connections[id2].localDescription }))
                                })
                                .catch(e => console.log(e))
                        })
                    }
                }
            })
        })
    }

    let silence = () => {
        let ctx = new AudioContext()
        let oscillator = ctx.createOscillator()
        let dst = oscillator.connect(ctx.createMediaStreamDestination())
        oscillator.start()
        ctx.resume()
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false })
    }
    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height })
        canvas.getContext('2d').fillRect(0, 0, width, height)
        let stream = canvas.captureStream()
        return Object.assign(stream.getVideoTracks()[0], { enabled: false })
    }

    let routeTo = useNavigate()

    let handleVideo = () => {
        setVideo(!video);
        // getUserMedia();
    }
    let handleAudio = () => {
        setAudio(!audio)
        // getUserMedia();
    }

    useEffect(() => {
        if (screen !== undefined) {
            getDislayMedia();
        }
    }, [screen])
    let handleScreen = () => {
        setScreen(!screen);
    }

    // let handleEndCall = () => {
    //     try {
    //         let tracks = localVideoref.current.srcObject.getTracks()
    //         tracks.forEach(track => track.stop())
    //     } catch (e) { }
    //     routeTo("/home");
    // }
    let handleEndCall = () => {
      try {
        window.localStream?.getTracks().forEach((track) => {
          track.stop();
        });
      } catch (error) {
        console.log(error);
      }

      Object.values(connections).forEach((connection) => {
        connection.close();
      });

      connections = {};

      Object.keys(pendingCandidates).forEach((key) => {
        delete pendingCandidates[key];
      });

      videoRef.current = [];
      setVideos([]);

      socketRef.current?.disconnect();

      routeTo("/home");
    };

    let openChat = () => {
        setModal(true);
        setNewMessages(0);
    }
    let closeChat = () => {
        setModal(false);
    }
    let handleMessage = (e) => {
        setMessage(e.target.value);
    }

    const addMessage = (data, sender, socketIdSender) => {
        setMessages((prevMessages) => [
            ...prevMessages,
            { sender: sender, data: data }
        ]);
        if (socketIdSender !== socketIdRef.current) {
            setNewMessages((prevNewMessages) => prevNewMessages + 1);
        }
    };



    let sendMessage = () => {
        socketRef.current.emit('chat-message', message, username)
        setMessage("");

        // this.setState({ message: "", sender: username })
    }

    
    let connect = () => {
        setAskForUsername(false);
        getMedia();
    }


    return (
      <div>
        {askForUsername === true ? (
          <div className="lobby">
            <div className="lobby-container">
              <div className="lobby-preview-section">
                <div className="preview-header">
                  <span className="live-dot"></span>
                  <span>Camera preview</span>
                </div>

                <div className="video-preview">
                  <video ref={localVideoref} autoPlay muted playsInline />

                  <div className="video-overlay">
                    <span className="preview-label">You</span>
                  </div>
                </div>
              </div>

              <div className="lobby-form-section">
                <div className="lobby-brand">
                  <h1 className="flashLogo">
                    <span style={{ color: "#222222" }}>Flash</span>Meet
                  </h1>
                </div>

                <div className="lobby-heading">
                  <h1>Ready to join?</h1>
                  <p>Set up your name before entering the meeting.</p>
                </div>

                <div className="lobby-input">
                  <TextField
                    fullWidth
                    label="Your name"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    variant="outlined"
                  />
                </div>

                <Button
                  fullWidth
                  variant="contained"
                  onClick={connect}
                  className="join-meeting-btn"
                >
                  Join meeting
                  <span className="join-arrow">→</span>
                </Button>

                <p className="lobby-footer">
                  Make sure your camera and microphone are ready.
                </p>
              </div>
            </div>
          </div>
        ) : 
(
  <div className={styles.meetVideoContainer}>

    {/* Chat Sidebar */}
    {showModal && (
      <div className={styles.chatRoom}>
        <div className={styles.chatContainer}>

          <div className={styles.chatHeader}>
            <h2>Messages</h2>
            <IconButton
              onClick={() => setModal(false)}
              style={{ color: "white" }}
            >
              <CloseIcon />
            </IconButton>
          </div>

          <div className={styles.chattingDisplay}>
            {messages.length !== 0 ? (
              messages.map((item, index) => (
                <div className={styles.messageItem} key={index}>
                  <p className={styles.messageSender}>
                    {item.sender}
                  </p>
                  <p className={styles.messageText}>
                    {item.data}
                  </p>
                </div>
              ))
            ) : (
              <div className={styles.emptyChat}>
                <ChatIcon />
                <p>No messages yet</p>
                <span>Start a conversation!</span>
              </div>
            )}
          </div>

          <div className={styles.chattingArea}>
            <TextField
              fullWidth
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type a message..."
              variant="outlined"
              size="small"
              onKeyDown={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
            />

            <Button
              variant="contained"
              onClick={sendMessage}
              className={styles.sendButton}
            >
              <SendIcon />
            </Button>
          </div>

        </div>
      </div>
    )}

    {/* Local Video */}
    <video
      className={styles.meetUserVideo}
      ref={localVideoref}
      autoPlay
      muted
      playsInline
    />

    {/* Other Participants */}
    <div className={styles.conferenceView}>
      {videos.map((video) => (
        <div key={video.socketId} className={styles.videoWrapper}>
          <video
            data-socket={video.socketId}
            ref={(ref) => {
              if (ref && video.stream && ref.srcObject !== video.stream) {
                ref.srcObject = video.stream;
              }
            }}
            autoPlay
            playsInline
          />
        </div>
      ))}
    </div>

    {/* Bottom Controls */}
    <div className={styles.buttonContainers}>

      <IconButton
        onClick={handleVideo}
        className={styles.controlButton}
      >
        {video ? <VideocamIcon /> : <VideocamOffIcon />}
      </IconButton>

      <IconButton
        onClick={handleAudio}
        className={styles.controlButton}
      >
        {audio ? <MicIcon /> : <MicOffIcon />}
      </IconButton>

      {screenAvailable && (
        <IconButton
          onClick={handleScreen}
          className={styles.controlButton}
        >
          {screen ? <ScreenShareIcon /> : <StopScreenShareIcon /> }
        </IconButton>
      )}

      <IconButton
        onClick={handleEndCall}
        className={styles.endCallButton}
      >
        <CallEndIcon />
      </IconButton>

      <Badge badgeContent={newMessages} max={999} color="error">
        <IconButton
          onClick={() => setModal(!showModal)}
          className={styles.controlButton}
        >
          <ChatIcon />
        </IconButton>
      </Badge>

    </div>

  </div>
)
}
      </div>
    );
}